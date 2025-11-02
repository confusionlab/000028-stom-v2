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

  constructor(blockHistoryHook: any, getDataMap: () => Map<string, any[]>) {
    this.blockHistory = blockHistoryHook;
    this.getDataMap = getDataMap;
  }

  setDataWriter(dataWriter: DataWriter) {
    this.dataWriter = dataWriter;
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
    const resolver = this.pendingContinueResolvers.get(nodeInstanceId);
    if (resolver) {
      resolver(data);
      this.pendingContinueResolvers.delete(nodeInstanceId);
    }
  }

  async process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    // Resolve data dependencies
    const nodeMap = engine.getNodeMap();
    if (!nodeMap) {
      throw new Error("Node map not available");
    }

    // Get all data KV entries for the session
    const dataMap = this.getDataMap();

    // Extract data dependencies from interpolation BEFORE resolution
    const { extractDataIds } = await import("../../data/dataDependencyHelper");
    const requiredDataIds = extractDataIds(node.props);
    
    // Check if any required data-ids are pending/processing
    // Need to wait for dependencies before rendering (spec 8.6 says data arrival ordering)
    // For now, we'll resolve props anyway, but in full implementation would wait
    
    // Resolve interpolations in props
    let resolvedProps = resolveAllInterpolations(node.props, dataMap);

    // For input nodes, ensure response prop exists (empty string initially)
    if (node["node-type"] === "input") {
      resolvedProps = {
        ...resolvedProps,
        response: resolvedProps.response ?? "",
      };
    }

    // Create active block
    const activeBlock: ActiveBlock = {
      "node-instance-id": nodeInstanceId,
      status: "pending",
      ui: {
        component: `${node.component}@${node["component-version"]}`,
        props: resolvedProps,
      },
    };

    // Notify active block change
    this.onActiveBlockChange?.(activeBlock);

    // Mark as active
    activeBlock.status = "active";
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
    
    await engine.addCompletedNode(nodeInstanceId);
    await engine.updateLatestNodeId(node["node-id"]);
    await engine.removeActiveInstance(nodeInstanceId);

    if (nextNodeId) {
      await engine.scheduleNextNode(nextNodeId);
    } else {
      // No next node - session completed
      await engine.updateStatus("completed");
    }
  }
}

