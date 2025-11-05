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
  metadata?: {
    label?: string;
    notes?: string;
  };
}

// Branch Switch (in props)
export interface BranchSwitch {
  var: string; // Variable path to check (e.g., "option.last.selected")
  cases: BranchCase[];
  default: NodeId; // Required default route (used when no case matches)
}

export interface BranchCase {
  value: any; // Value to match against
  to: NodeId; // Node ID to route to
}

// Node Map
export interface NodeMap {
  "node-map-id": NodeMapId;
  "first-node": NodeId;
  nodes: Record<NodeId, NodeObject>;
  metadata: {
    title?: string;
    version: string;
    createdAt: string;
    editor?: {
      positions: Record<NodeId, { x: number; y: number }>;
    };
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

// Branch Switch Result - captures resolved values for debugging
export interface BranchSwitchResult {
  var: string;
  varValue: any; // Resolved value of the variable
  matchedCase?: BranchCase;
  routedTo: NodeId; // Always defined since default is required
}

export interface BranchAction {
  type: "branch";
  timestamp: string;
  switch: BranchSwitch;
  result: BranchSwitchResult;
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

