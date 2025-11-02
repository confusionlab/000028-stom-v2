import type { NodeObject, NodeId, NodeInstanceId } from "../types";
import type { ExecutionEngine } from "./executionEngine";

export interface ActiveBlockProcessor {
  process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void>;
}

export interface AIProcessor {
  process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void>;
}

export interface PageProcessor {
  process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void>;
}

export interface BranchProcessor {
  process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void>;
}

