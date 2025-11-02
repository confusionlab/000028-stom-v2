import type { NodeObject, NodeInstanceId } from "../../types";
import type { ExecutionEngine } from "../executionEngine";
import type { BranchProcessor as BranchProcessorInterface } from "../types";
import { resolveAllInterpolations } from "../../data/interpolationHelper";
import { useAppendActionHistory } from "../../stores/actionHistoryStore";

export class BranchProcessor implements BranchProcessorInterface {
  private actionHistory: any;
  private getDataMap: () => Map<string, any[]>;
  private aiProcessorRef: any = null; // Reference to AI processor for dependency checking

  constructor(actionHistoryHook: any, getDataMap: () => Map<string, any[]>) {
    this.actionHistory = actionHistoryHook;
    this.getDataMap = getDataMap;
  }

  setAIProcessorRef(aiProcessor: any) {
    this.aiProcessorRef = aiProcessor;
  }

  async process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    const nodeMap = engine.getNodeMap();
    if (!nodeMap) {
      throw new Error("Node map not available");
    }

    // Evaluate branch condition
    const condition = node["branch-condition"];
    if (!condition) {
      throw new Error("Branch node missing branch-condition");
    }

    // Extract data dependencies from branch-condition BEFORE resolution
    const { extractDataIds } = await import("../../data/dataDependencyHelper");
    const requiredDataIds = extractDataIds(condition);
    
    // Check if any required data-ids are pending/processing in queues
    // Wait reactively until all dependencies are ready
    let isBlockedByDependency = false;
    for (const dataId of requiredDataIds) {
      if (this.aiProcessorRef?.isDataIdPending?.(dataId)) {
        isBlockedByDependency = true;
        break;
      }
    }
    
    // Poll until all dependencies are ready
    if (isBlockedByDependency) {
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
    }
    
    // NOW get data map and evaluate condition (all dependencies are ready)
    const dataMap = this.getDataMap();

    // Resolve interpolations in props (if any)
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);

    const result = this.evaluateCondition(condition, dataMap);

    // Log action
    if (this.actionHistory) {
      await this.actionHistory({
        status: "success",
        action: {
          type: "branch",
          timestamp: new Date().toISOString(),
          condition: result,
          route: result,
        },
      });
    }

    // Determine next node based on routes
    const nextNodeId = this.determineNextNode(node, result);

    // Complete node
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

  private evaluateCondition(condition: any, dataMap: Map<string, any>): boolean {
    if (condition.op) {
      // Logical operation
      if (condition.op === "and") {
        return condition.args.every((arg: any) => this.evaluateCondition(arg, dataMap));
      } else if (condition.op === "or") {
        return condition.args.some((arg: any) => this.evaluateCondition(arg, dataMap));
      }
    }

    // Comparison
    if (condition.left && condition.cmp && condition.right) {
      const leftValue = this.resolveValue(condition.left, dataMap);
      const rightValue = this.resolveValue(condition.right, dataMap);

      switch (condition.cmp) {
        case "==":
          return leftValue === rightValue;
        case "!=":
          return leftValue !== rightValue;
        case ">":
          return leftValue > rightValue;
        case ">=":
          return leftValue >= rightValue;
        case "<":
          return leftValue < rightValue;
        case "<=":
          return leftValue <= rightValue;
        default:
          return false;
      }
    }

    return false;
  }

  private resolveValue(value: any, dataMap: Map<string, any>): any {
    if (value.var) {
      // Variable reference - need to resolve from dataMap
      const varPath = value.var;
      // For now, just return the path
      return dataMap.get(varPath);
    } else if (value.const !== undefined) {
      return value.const;
    }
    return undefined;
  }

  private determineNextNode(node: NodeObject, conditionResult: any): string | undefined {
    // In full implementation, would check routes
    // For now, just use next-node
    return node["next-node"];
  }
}

