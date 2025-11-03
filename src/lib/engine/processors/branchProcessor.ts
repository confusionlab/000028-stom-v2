import type { NodeObject, NodeInstanceId } from "../../types";
import type { ExecutionEngine } from "../executionEngine";
import type { BranchProcessor as BranchProcessorInterface } from "../types";
import { resolveAllInterpolations, resolveInterpolation } from "../../data/interpolationHelper";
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

    console.log("[ PIPELINE ] BranchProcessor processing:", node["node-id"]);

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
      console.log("[ PIPELINE ] BranchProcessor waiting for dependencies:", requiredDataIds);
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
      console.log("[ PIPELINE ] BranchProcessor dependencies ready");
    }
    
    // NOW get data map and evaluate condition (all dependencies are ready)
    const dataMap = this.getDataMap();

    // Resolve interpolations in props (if any)
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);

    const { result, evaluated } = this.evaluateConditionWithDetails(condition, dataMap);

    console.log("[ PIPELINE ] BranchProcessor evaluated condition:", result);

    // Determine next node based on routes
    const nextNodeId = this.determineNextNode(node, result);

    // Log action
    if (this.actionHistory) {
      await this.actionHistory({
        nodeInstanceId,
        status: "success",
        action: {
          type: "branch",
          timestamp: new Date().toISOString(),
          condition: condition,
          evaluated: evaluated,
          "next-node-id": nextNodeId,
        },
      });
    }

    console.log("[ PIPELINE ] BranchProcessor completing node:", node["node-id"], "next:", nextNodeId);

    // Complete node
    await engine.addCompletedNode(nodeInstanceId);
    await engine.updateLatestNodeId(node["node-id"]);
    await engine.removeActiveInstance(nodeInstanceId);

    if (nextNodeId) {
      await engine.scheduleNextNode(nextNodeId);
    } else {
      // No next node - session completed
      console.log("[ PIPELINE ] BranchProcessor session completed, no next node");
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

  private evaluateConditionWithDetails(condition: any, dataMap: Map<string, any>): { result: boolean; evaluated: any } {
    if (condition.op) {
      // Logical operation
      const evaluatedArgs = condition.args.map((arg: any) => this.evaluateConditionWithDetails(arg, dataMap));
      const results = evaluatedArgs.map((arg: any) => arg.result);
      
      let result: boolean;
      if (condition.op === "and") {
        result = results.every((r: boolean) => r === true);
      } else if (condition.op === "or") {
        result = results.some((r: boolean) => r === true);
      } else {
        result = false;
      }
      
      return {
        result,
        evaluated: {
          op: condition.op,
          args: evaluatedArgs,
        },
      };
    }

    // Comparison
    if (condition.left && condition.cmp && condition.right) {
      const leftValue = this.resolveValue(condition.left, dataMap);
      const rightValue = this.resolveValue(condition.right, dataMap);

      let result: boolean;
      switch (condition.cmp) {
        case "==":
          result = leftValue === rightValue;
          break;
        case "!=":
          result = leftValue !== rightValue;
          break;
        case ">":
          result = leftValue > rightValue;
          break;
        case ">=":
          result = leftValue >= rightValue;
          break;
        case "<":
          result = leftValue < rightValue;
          break;
        case "<=":
          result = leftValue <= rightValue;
          break;
        default:
          result = false;
      }

      return {
        result,
        evaluated: {
          left: leftValue,
          cmp: condition.cmp,
          right: rightValue,
        },
      };
    }

    return { result: false, evaluated: {} };
  }

  private resolveValue(value: any, dataMap: Map<string, any>): any {
    if (value.var) {
      // Variable reference - need to resolve from dataMap
      const varPath = value.var;
      
      // Extract base data-id from path (before .last, .first, [, or nested property)
      const baseMatch = varPath.match(/^([^\[]+)/);
      if (!baseMatch) {
        return undefined;
      }
      
      const baseDataId = baseMatch[1].split('.')[0]; // Get base data-id before any dots
      const dataValue = dataMap.get(baseDataId);
      
      if (dataValue === undefined) {
        return undefined;
      }
      
      // Use interpolation helper to resolve paths like "sentiment.last.selected"
      const interpolation = `\${${varPath}}`;
      try {
        const result = resolveInterpolation(interpolation, dataValue);
        return result.resolvedValue;
      } catch (error) {
        // If interpolation fails, return undefined
        return undefined;
      }
    } else if (value.const !== undefined) {
      return value.const;
    }
    return undefined;
  }

  private determineNextNode(node: NodeObject, conditionResult: boolean): string | undefined {
    // Check if node has routes property for conditional routing
    const routes = (node as any)["routes"];
    if (routes && Array.isArray(routes)) {
      // Find a matching route based on condition result
      for (const route of routes) {
        const when = route.when;
        // Check if route has a result matcher
        if (when && when.result !== undefined) {
          if (conditionResult === when.result) {
            return route.to;
          }
        }
      }
    }
    
    // Fall back to next-node
    return node["next-node"];
  }
}

