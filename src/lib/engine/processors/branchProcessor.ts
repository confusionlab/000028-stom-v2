import type { NodeObject, NodeInstanceId, BranchSwitch } from "../../types";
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

    // Get switch configuration from props
    const switchConfig: BranchSwitch = node.props.switch;
    if (!switchConfig || !switchConfig.var || !switchConfig.cases || !switchConfig.default) {
      throw new Error("Branch node missing switch configuration in props (requires var, cases, and default)");
    }

    // Extract data dependencies from switch.var BEFORE resolution
    // The var path like "option.last.selected" references a data-id
    // Extract base data-id from var path (e.g., "option.last.selected" → "option")
    const baseMatch = switchConfig.var.match(/^([^\[]+)/);
    const baseDataId = baseMatch ? baseMatch[1].split('.')[0] : null;
    const requiredDataIds = baseDataId ? new Set([baseDataId]) : new Set<string>();
    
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
    
    // NOW get data map and resolve variable value (all dependencies are ready)
    const dataMap = this.getDataMap();

    // Resolve interpolations in props (if any) - this handles any interpolation in switch cases too
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);
    const resolvedSwitch: BranchSwitch = resolvedProps.switch;

    // Resolve the variable value
    const varValue = this.resolveVariableValue(resolvedSwitch.var, dataMap);
    console.log("[ PIPELINE ] BranchProcessor resolved variable:", resolvedSwitch.var, "=", varValue);

    // Find matching case
    const matchedCase = resolvedSwitch.cases.find(case_ => {
      // Use deep equality for matching (handles objects, arrays, primitives)
      return this.deepEqual(case_.value, varValue);
    });

    const nextNodeId = matchedCase ? matchedCase.to : resolvedSwitch.default;

    console.log("[ PIPELINE ] BranchProcessor switch result:", {
      var: resolvedSwitch.var,
      varValue,
      matchedCase: matchedCase?.value,
      routedTo: nextNodeId,
    });

    // Log action
    if (this.actionHistory) {
      await this.actionHistory({
        nodeInstanceId,
        status: "success",
        action: {
          type: "branch",
          timestamp: new Date().toISOString(),
          switch: resolvedSwitch,
          result: {
            var: resolvedSwitch.var,
            varValue,
            matchedCase,
            routedTo: nextNodeId,
          },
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

  private resolveVariableValue(varPath: string, dataMap: Map<string, any>): any {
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
  }

  private deepEqual(a: any, b: any): boolean {
    // Handle primitives and null
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (typeof a !== typeof b) return false;

    // Handle arrays
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!this.deepEqual(a[i], b[i])) return false;
      }
      return true;
    }

    // Handle objects
    if (typeof a === "object" && typeof b === "object") {
      const keysA = Object.keys(a);
      const keysB = Object.keys(b);
      
      if (keysA.length !== keysB.length) return false;
      
      for (const key of keysA) {
        if (!keysB.includes(key)) return false;
        if (!this.deepEqual(a[key], b[key])) return false;
      }
      return true;
    }

    return false;
  }
}

