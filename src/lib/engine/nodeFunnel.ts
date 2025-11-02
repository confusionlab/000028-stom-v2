import { nanoid } from "nanoid";
import type { NodeId, NodeInstanceId, NodeMap, NodeObject } from "../types";
import type { ExecutionEngine } from "./executionEngine";
import type { ActiveBlockProcessor, AIProcessor, BranchProcessor, PageProcessor } from "./types";

export class NodeFunnel {
  constructor(
    private activeBlockProcessor: ActiveBlockProcessor,
    private aiProcessor: AIProcessor,
    private pageProcessor: PageProcessor,
    private branchProcessor: BranchProcessor,
    private executionEngine: ExecutionEngine
  ) {}

  async processNode(nodeId: NodeId, nodeMap: NodeMap): Promise<void> {
    const node = nodeMap.nodes[nodeId];
    if (!node) {
      throw new Error(`Node not found: ${nodeId}`);
    }

    // Generate node instance ID
    const nodeInstanceId = nanoid();

    // Add to active instances in execution engine
    // This will be managed by ExecutionEngine

    // Route to appropriate processor
    await this.routeToProcessor(node, nodeInstanceId);
  }

  private async routeToProcessor(node: NodeObject, nodeInstanceId: NodeInstanceId): Promise<void> {
    switch (node["node-type"]) {
      case "display":
      case "input":
        await this.activeBlockProcessor.process(node, nodeInstanceId, this.executionEngine);
        break;

      case "ai":
        await this.aiProcessor.process(node, nodeInstanceId, this.executionEngine);
        break;

      case "page":
        await this.pageProcessor.process(node, nodeInstanceId, this.executionEngine);
        break;

      case "branch":
        await this.branchProcessor.process(node, nodeInstanceId, this.executionEngine);
        break;

      default:
        throw new Error(`Unknown node type: ${node["node-type"]}`);
    }
  }
}

