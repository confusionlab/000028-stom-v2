import type { NodeObject, NodeInstanceId, ActiveBlock } from "../../types";
import type { ExecutionEngine } from "../executionEngine";
import type { ActiveBlockProcessor as ActiveBlockProcessorInterface } from "../types";
import { resolveAllInterpolations } from "../../data/interpolationHelper";
import { useAppendBlockHistory } from "../../stores/blockHistoryStore";
import { DataWriter } from "../../data/dataWriter";

export class ActiveBlockProcessor implements ActiveBlockProcessorInterface {
  private blockHistory: any;
  private dataWriter: DataWriter | null = null;
  private getDataMap: () => Map<string, any[]>;
  private onContinueCallback?: (nodeInstanceId: NodeInstanceId, data?: any) => void;
  private onActiveBlockChange?: (activeBlock: ActiveBlock | null) => void;
  private pendingContinueResolvers: Map<NodeInstanceId, (data?: any) => void> = new Map();
  private aiProcessorRef: any = null; // Reference to AI processor for dependency checking

  constructor(blockHistoryHook: any, getDataMap: () => Map<string, any[]>) {
    this.blockHistory = blockHistoryHook;
    this.getDataMap = getDataMap;
  }

  setDataWriter(dataWriter: DataWriter) {
    this.dataWriter = dataWriter;
  }

  setAIProcessorRef(aiProcessor: any) {
    this.aiProcessorRef = aiProcessor;
  }

  setOnContinueCallback(callback: (nodeInstanceId: NodeInstanceId, data?: any) => void) {
    this.onContinueCallback = callback;
  }

  setOnActiveBlockChange(callback: (activeBlock: ActiveBlock | null) => void) {
    this.onActiveBlockChange = callback;
  }

  /**
   * External continue() method called by Renderer
   */
  async continue(nodeInstanceId: NodeInstanceId, data?: any): Promise<void> {
    console.log("[ PIPELINE ] ActiveBlockProcessor continue called for:", nodeInstanceId);
    const resolver = this.pendingContinueResolvers.get(nodeInstanceId);
    if (resolver) {
      resolver(data);
      this.pendingContinueResolvers.delete(nodeInstanceId);
    }
  }

  async process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    const nodeMap = engine.getNodeMap();
    if (!nodeMap) {
      throw new Error("Node map not available");
    }

    console.log("[ PIPELINE ] ActiveBlockProcessor processing:", node["node-id"], "type:", node["node-type"]);

    // Extract data dependencies from interpolation BEFORE resolution
    const { extractDataIds } = await import("../../data/dataDependencyHelper");
    const requiredDataIds = extractDataIds(node.props);
    
    // Check if any required data-ids are pending/processing in queues
    // Wait reactively until all dependencies are ready (data arrival ordering per spec 8.6)
    let isBlockedByDependency = false;
    for (const dataId of requiredDataIds) {
      if (this.aiProcessorRef?.isDataIdPending?.(dataId)) {
        isBlockedByDependency = true;
        break;
      }
    }
    
    // Poll until all dependencies are ready
    if (isBlockedByDependency) {
      console.log("[ PIPELINE ] ActiveBlockProcessor waiting for dependencies:", requiredDataIds);
      // Expose a pending placeholder so the UI can render PendingDots
      const pendingBlock: ActiveBlock = {
        "node-instance-id": nodeInstanceId,
        status: "pending",
        ui: {
          component: `${node.component}@${node["component-version"]}`,
          // While pending, UI props are not needed; keep minimal structure
          props: {},
        },
      };
      console.log("[ ACTIVE BLOCK ] pending", {
        nodeInstanceId,
        nodeId: node["node-id"],
        requiredDataIds: Array.from(requiredDataIds),
      });
      this.onActiveBlockChange?.(pendingBlock);
      while (true) {
        let allReady = true;
        for (const dataId of requiredDataIds) {
          if (this.aiProcessorRef?.isDataIdPending?.(dataId)) {
            allReady = false;
            break;
          }
        }
        
        if (allReady) {
          break;
        }
        
        // Wait 100ms before checking again
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      console.log("[ PIPELINE ] ActiveBlockProcessor dependencies ready");
      console.log("[ ACTIVE BLOCK ] dependencies ready", {
        nodeInstanceId,
        nodeId: node["node-id"],
      });
    }
    
    // NOW resolve interpolations in props (all dependencies are ready)
    const dataMap = this.getDataMap();
    let resolvedProps = resolveAllInterpolations(node.props, dataMap);

    // For input nodes, ensure response prop exists (empty string initially)
    if (node["node-type"] === "input") {
      resolvedProps = {
        ...resolvedProps,
        response: resolvedProps.response ?? "",
      };
    }

    // Create active block with fully resolved props
    const activeBlock: ActiveBlock = {
      "node-instance-id": nodeInstanceId,
      status: "active",
      ui: {
        component: `${node.component}@${node["component-version"]}`,
        props: resolvedProps,
      },
    };

    // Notify active block change (no pending status for active blocks - only snapshots show pending)
    this.onActiveBlockChange?.(activeBlock);

    // Wait for continue() to be called
    const continueData = await new Promise<any>((resolve) => {
      this.pendingContinueResolvers.set(nodeInstanceId, resolve);
    });

    // Prepare props for block history (start with resolved props)
    let finalProps = { ...resolvedProps };

    // Handle input node data writing
    if (node["node-type"] === "input" && node["write-data-id"] && this.dataWriter && continueData !== undefined) {
      // Schema reference for input data: component-id@version (defaults to inputDataSchema)
      const schemaRef = `${node.component}@${node["component-version"]}`;
      
      // Write data using DataWriter (authoritative validation)
      // DataWriter will resolve schema and validate
      const absoluteDataId = await this.dataWriter.writeData(
        node["write-data-id"],
        schemaRef,
        nodeInstanceId,
        continueData
      );
      
      // Update response prop with the actual written value (fully resolved, not interpolation string)
      // For Input nodes, we need to extract the value from the written data
      // The continueData is in the format { value: string } matching inputDataSchema
      const writtenValue = continueData.value || continueData;
      finalProps = {
        ...finalProps,
        response: writtenValue,
      };
    }

    // Add to block history with final props (which includes resolved response value for inputs)
    // Do this BEFORE clearing active block to prevent blank flash
    if (this.blockHistory) {
      await this.blockHistory({
        nodeInstanceId,
        type: node["node-type"],
        component: `${node.component}@${node["component-version"]}`,
        props: finalProps,
      });
    }

    // Clear active block AFTER adding to history
    // The renderer will detect the block in history and stop rendering it as active,
    // creating a seamless transition from active to snapshot
    this.onActiveBlockChange?.(null);

    // Complete the node
    const nextNodeId = node["next-node"];
    
    console.log("[ PIPELINE ] ActiveBlockProcessor completing node:", node["node-id"], "next:", nextNodeId);
    
    await engine.addCompletedNode(nodeInstanceId);
    await engine.updateLatestNodeId(node["node-id"]);
    await engine.removeActiveInstance(nodeInstanceId);

    if (nextNodeId) {
      await engine.scheduleNextNode(nextNodeId);
    } else {
      // No next node - session completed
      console.log("[ PIPELINE ] ActiveBlockProcessor session completed, no next node");
      await engine.updateStatus("completed");
    }
  }
}

