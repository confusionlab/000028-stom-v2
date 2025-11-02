import type { NodeObject, NodeInstanceId } from "../../types";
import type { ExecutionEngine } from "../executionEngine";
import type { ActiveBlockProcessor as ActiveBlockProcessorInterface } from "../types";
import { resolveAllInterpolations } from "../../data/interpolationHelper";
import { useAppendBlockHistory } from "../../stores/blockHistoryStore";
import { DataWriter } from "../../data/dataWriter";

export class ActiveBlockProcessor implements ActiveBlockProcessorInterface {
  private blockHistory: any;
  private dataWriter: DataWriter | null = null;

  constructor(blockHistoryHook: any) {
    this.blockHistory = blockHistoryHook;
  }

  setDataWriter(dataWriter: DataWriter) {
    this.dataWriter = dataWriter;
  }

  async process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    // Resolve data dependencies
    const nodeMap = engine.getNodeMap();
    if (!nodeMap) {
      throw new Error("Node map not available");
    }

    // Get all data KV entries for the session (would need to inject this)
    const dataMap = new Map();

    // Resolve interpolations in props
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);

    // Wait for continue() to be called (handled by renderer)
    // For now, just mark as complete
    if (this.blockHistory) {
      await this.blockHistory({
        nodeInstanceId,
        type: node["node-type"],
        component: `${node.component}@${node["component-version"]}`,
        props: resolvedProps,
      });
    }

    // Handle input node data writing
    if (node["node-type"] === "input" && node["write-data-id"] && this.dataWriter) {
      // Data would be provided by renderer/component
      // This is a placeholder
    }

    // Complete the node
    const nextNodeId = node["next-node"];
    
    await engine.addCompletedNode(nodeInstanceId);
    await engine.updateLatestNodeId(node.nodeId);
    await engine.removeActiveInstance(nodeInstanceId);

    if (nextNodeId) {
      await engine.scheduleNextNode(nextNodeId);
    } else {
      // No next node - session completed
      await engine.updateStatus("completed");
    }
  }
}

