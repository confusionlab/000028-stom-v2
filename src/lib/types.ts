// Core Type Definitions

export type NodeId = string;
export type NodeInstanceId = string;
export type SessionId = string;
export type NodeMapId = string;
export type ComponentId = string;
export type DataId = string;
export type PageId = string;
export type Qid = string;

export type NodeType = "display" | "input" | "ai" | "page" | "branch";

// Node Object
export interface NodeObject {
  "node-id": NodeId;
  "node-type": NodeType;
  component: ComponentId;
  "component-version": string;
  props: Record<string, any>;
  "write-data-id"?: DataId;
  "next-node"?: NodeId;
  "branch-condition"?: BranchCondition;
  metadata?: {
    label?: string;
    notes?: string;
  };
}

// Branch Condition
export interface BranchCondition {
  op: "and" | "or";
  args: BranchArg[];
}

export type BranchArg =
  | {
      left: { var: string };
      cmp: "==" | "!=" | ">" | ">=" | "<" | "<=";
      right: { const?: any; var?: any };
    }
  | {
      op: "and" | "or";
      args: BranchArg[];
    };

// Node Map
export interface NodeMap {
  "node-map-id": NodeMapId;
  "first-node": NodeId;
  nodes: Record<NodeId, NodeObject>;
  metadata: {
    title?: string;
    version: string;
    createdAt: string;
  };
}

// Component Registry
export interface ComponentRegistry {
  "component-id": ComponentId;
  version: string;
  "node-types": NodeType[];
  propsSchema: any; // JSON Schema
  inputDataSchema?: any; // JSON Schema
  capabilities?: {
    usesAI?: {
      model?: string;
      parameters?: any;
      "prompt-template"?: string;
      outputSchema?: any; // JSON Schema
    };
    editsPage?: {
      allowedOperations: ("set" | "upsert" | "patch" | "delete")[];
      allowedPaths?: string[];
      schema?: any; // JSON Schema
    };
  };
}

// Data KV Instance
export interface DataKVInstance {
  timestamp: string;
  "node-instance-id": NodeInstanceId;
  data: any;
}

// Block History Entry
export interface BlockHistoryEntry {
  "node-instance-id": NodeInstanceId;
  timestamp: string;
  type: "display" | "input";
  component: string; // component-id@version
  props: Record<string, any>;
}

// Action History Entry
export type ActionStatus = "enqueued" | "processing" | "success" | "error";

export interface ActionHistoryEntry {
  "node-instance-id": NodeInstanceId;
  timestamp: string;
  status: ActionStatus;
  error?: string;
  qid?: Qid;
  "queue-order"?: number;
  action: AIAction | PageAction | BranchAction;
}

// Actions
export interface AIAction {
  type: "ai";
  timestamp: string;
  request: {
    "user-prompt": string;
    "system-prompt-template": string;
    vars: Record<string, any>;
    model: string;
  };
  response?: {
    rawText?: string;
    json?: any;
  };
  "write-data-id"?: DataId;
}

export interface PageAction {
  type: "page";
  timestamp: string;
  "page-id": PageId;
  ops: PageOp[];
}

export interface PageOp {
  op: "set" | "upsert" | "patch" | "delete";
  path: string; // JSON Pointer
  value?: any;
}

// Branch Evaluation Result - captures resolved values for debugging
export interface BranchEvaluationResult {
  result: boolean;
  evaluated: {
    op?: "and" | "or";
    args?: any[];
    left?: any;
    cmp?: "==" | "!=" | ">" | ">=" | "<" | "<=";
    right?: any;
  };
}

export interface BranchAction {
  type: "branch";
  timestamp: string;
  condition: BranchCondition;
  evaluated?: BranchEvaluationResult;
  "next-node-id"?: NodeId;
  route?: {
    when: BranchCondition;
    to: NodeId;
  };
}

// Execution State
export type ExecutionStatus = "running" | "completed" | "paused" | "error";

export interface ExecutionState {
  "session-id": SessionId;
  "node-map-id": NodeMapId;
  "started-at": string;
  "latest-node-id"?: NodeId;
  status: ExecutionStatus;
  "completed-nodes": NodeInstanceId[];
  "active-instances": NodeInstanceId[];
  error?: string;
}

// Active Block
export interface ActiveBlock {
  "node-instance-id": NodeInstanceId;
  status: "pending" | "active";
  ui: {
    component: string; // component-id@version
    props: Record<string, any>;
  };
}

// Queue Entry
export interface QueueEntry {
  "node-instance-id": NodeInstanceId;
  status: "pending" | "processing";
  "queue-order": number;
  action: AIAction | PageAction;
}

// Session Metadata
export interface SessionMetadata {
  title?: string;
  templateName?: string;
  lastActivityAt: number;
  nodeCount?: number;
  completedNodeCount?: number;
}

