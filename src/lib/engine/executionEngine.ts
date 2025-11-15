import { nanoid } from "nanoid";
import type { 
  ExecutionState, 
  NodeId, 
  NodeInstanceId, 
  NodeMap, 
  ExecutionStatus,
  NodeObject,
  SessionId
} from "../types";
import type { 
  AIProcessor, 
  ActiveBlockProcessor, 
  BranchProcessor, 
  PageProcessor 
} from "./types";

export interface ExecutionEngineCallbacks {
  onStateChange?: (state: ExecutionState) => void;
  onError?: (error: Error) => void;
}

export class ExecutionEngine {
  private nodeMap: NodeMap | null = null;
  private currentState: ExecutionState | null = null;
  private activeBlockProcessor: ActiveBlockProcessor | null = null;
  private aiProcessor: AIProcessor | null = null;
  private pageProcessor: PageProcessor | null = null;
  private branchProcessor: BranchProcessor | null = null;
  private callbacks: ExecutionEngineCallbacks;

  constructor(callbacks: ExecutionEngineCallbacks = {}) {
    this.callbacks = callbacks;
  }

  setNodeMap(nodeMap: NodeMap) {
    this.nodeMap = nodeMap;
  }

  setProcessors(
    activeBlockProcessor: ActiveBlockProcessor,
    aiProcessor: AIProcessor,
    pageProcessor: PageProcessor,
    branchProcessor: BranchProcessor
  ) {
    this.activeBlockProcessor = activeBlockProcessor;
    this.aiProcessor = aiProcessor;
    this.pageProcessor = pageProcessor;
    this.branchProcessor = branchProcessor;
  }

  async start(nodeMap: NodeMap, sessionId?: SessionId) {
    this.nodeMap = nodeMap;
    
    // Initialize execution state if not already set
    if (!this.currentState) {
      if (!sessionId) {
        throw new Error("Cannot start execution: sessionId is required");
      }
      this.currentState = {
        "session-id": sessionId,
        "node-map-id": nodeMap["node-map-id"],
        "started-at": new Date().toISOString(),
        "latest-node-id": undefined,
        status: "running",
        "completed-nodes": [],
        "active-instances": [],
      };
    }
    
    // Start with first node - auto-execute immediately
    const firstNodeId = nodeMap["first-node"];
    if (!firstNodeId) {
      throw new Error("Cannot start execution: nodeMap has no first-node");
    }
    console.log("[ PIPELINE ] ExecutionEngine starting, auto-executing first node:", firstNodeId);
    await this.scheduleNextNode(firstNodeId);
  }

  async resume(state: ExecutionState, nodeMap: NodeMap) {
    this.currentState = state;
    this.nodeMap = nodeMap;
    
    if (!state["latest-node-id"]) {
      throw new Error("Cannot resume: no latest-node-id in execution state");
    }

    console.log("[ PIPELINE ] ExecutionEngine resuming, scheduling node:", state["latest-node-id"]);
    await this.scheduleNextNode(state["latest-node-id"]);
  }

  async scheduleNextNode(nodeId: NodeId) {
    if (!this.nodeMap) {
      throw new Error("Cannot schedule node: nodeMap not set");
    }

    const node = this.nodeMap.nodes[nodeId];
    if (!node) {
      throw new Error(`Node not found: ${nodeId}`);
    }

    // Generate node instance ID
    const nodeInstanceId = nanoid();

    // Add to active instances
    if (!this.currentState) {
      throw new Error("Cannot schedule node: execution state not initialized");
    }

    const updatedActiveInstances = [...this.currentState["active-instances"], nodeInstanceId];
    
    // Update state
    this.currentState = {
      ...this.currentState,
      "active-instances": updatedActiveInstances,
      "latest-node-id": nodeId,
    };

    // Persist state
    await this.persistState();

    console.log("[ PIPELINE ] Scheduling node:", nodeId, "type:", node["node-type"], "instance:", nodeInstanceId);

    // Route to appropriate processor
    await this.routeToProcessor(node, nodeInstanceId);
  }

  private async routeToProcessor(node: NodeObject, nodeInstanceId: NodeInstanceId) {
    try {
      switch (node["node-type"]) {
        case "display":
        case "input":
          if (!this.activeBlockProcessor) {
            throw new Error("ActiveBlockProcessor not set");
          }
          console.log("[ PIPELINE ] Routing to ActiveBlockProcessor:", node["node-id"]);
          await this.activeBlockProcessor.process(node, nodeInstanceId, this);
          break;

        case "ai":
          if (!this.aiProcessor) {
            throw new Error("AIProcessor not set");
          }
          console.log("[ PIPELINE ] Routing to AIProcessor:", node["node-id"]);
          await this.aiProcessor.process(node, nodeInstanceId, this);
          break;

        case "page":
          if (!this.pageProcessor) {
            throw new Error("PageProcessor not set");
          }
          console.log("[ PIPELINE ] Routing to PageProcessor:", node["node-id"]);
          await this.pageProcessor.process(node, nodeInstanceId, this);
          break;

        case "branch":
          if (!this.branchProcessor) {
            throw new Error("BranchProcessor not set");
          }
          console.log("[ PIPELINE ] Routing to BranchProcessor:", node["node-id"]);
          await this.branchProcessor.process(node, nodeInstanceId, this);
          break;

        default:
          throw new Error(`Unknown node type: ${node["node-type"]}`);
      }
    } catch (error) {
      console.error("[ PIPELINE ] Error processing node:", node["node-id"], error);
      this.callbacks.onError?.(error as Error);
      throw error;
    }
  }

  async removeActiveInstance(nodeInstanceId: NodeInstanceId) {
    if (!this.currentState) return;

    const updatedActiveInstances = this.currentState["active-instances"].filter(
      id => id !== nodeInstanceId
    );

    this.currentState = {
      ...this.currentState,
      "active-instances": updatedActiveInstances,
    };

    await this.persistState();
  }

  async updateLatestNodeId(nodeId: NodeId) {
    if (!this.currentState) return;

    this.currentState = {
      ...this.currentState,
      "latest-node-id": nodeId,
    };

    await this.persistState();
  }

  async addCompletedNode(nodeInstanceId: NodeInstanceId) {
    if (!this.currentState) return;

    const updatedCompletedNodes = [...this.currentState["completed-nodes"], nodeInstanceId];
    
    this.currentState = {
      ...this.currentState,
      "completed-nodes": updatedCompletedNodes,
    };

    await this.persistState();
  }

  async updateStatus(status: ExecutionStatus, error?: string) {
    if (!this.currentState) return;

    this.currentState = {
      ...this.currentState,
      status,
      error,
    };

    await this.persistState();

    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange(this.currentState);
    }
  }

  getState(): ExecutionState | null {
    return this.currentState;
  }

  getNodeMap(): NodeMap | null {
    return this.nodeMap;
  }

  private async persistState() {
    if (!this.currentState) return;

    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange(this.currentState);
    }
  }
}

