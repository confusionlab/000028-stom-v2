import { ExecutionEngine } from "./executionEngine";
import { NodeFunnel } from "./nodeFunnel";
import { ActiveBlockProcessor } from "./processors/activeBlockProcessor";
import { AIProcessor } from "./processors/aiProcessor";
import { PageProcessor } from "./processors/pageProcessor";
import { BranchProcessor } from "./processors/branchProcessor";
import { DataWriter } from "../data/dataWriter";
import type { NodeMap, ExecutionState, ActiveBlock, NodeInstanceId, SessionId } from "../types";

export interface SessionExecutionManagerCallbacks {
  onActiveBlockChange?: (activeBlock: ActiveBlock | null) => void;
  onStateChange?: (state: ExecutionState) => void;
  onError?: (error: Error) => void;
}

export interface SessionExecutionManagerHooks {
  appendBlockHistory: (params: {
    nodeInstanceId: NodeInstanceId;
    type: "display" | "input";
    component: string;
    props: Record<string, any>;
  }) => Promise<void>;
  appendActionHistory: (params: {
    nodeInstanceId?: NodeInstanceId;
    status: "enqueued" | "processing" | "success" | "error";
    error?: string;
    qid?: string;
    queueOrder?: number;
    action: any;
  }) => Promise<void>;
  aiAction: (params: { request: any; outputSchema?: any }) => Promise<any>;
  upsertPage: (params: { sessionId: SessionId; pageId: string; doc: any }) => Promise<void>;
  appendData: (params: {
    sessionId: SessionId;
    dataId: string;
    schemaRef: string;
    nodeInstanceId: NodeInstanceId;
    data: any;
  }) => Promise<void>;
  getDataMap: () => Map<string, any[]>;
}

/**
 * SessionExecutionManager coordinates ExecutionEngine, processors, and active block state
 * for a single session execution.
 */
export class SessionExecutionManager {
  private executionEngine: ExecutionEngine;
  private nodeFunnel: NodeFunnel;
  private activeBlockProcessor: ActiveBlockProcessor;
  private aiProcessor: AIProcessor;
  private pageProcessor: PageProcessor;
  private branchProcessor: BranchProcessor;
  private dataWriter: DataWriter;
  
  private currentActiveBlock: ActiveBlock | null = null;
  private callbacks: SessionExecutionManagerCallbacks;
  private sessionId: SessionId;

  constructor(
    sessionId: SessionId,
    hooks: SessionExecutionManagerHooks,
    callbacks: SessionExecutionManagerCallbacks = {}
  ) {
    this.sessionId = sessionId;
    this.callbacks = callbacks;
    
    // Create DataWriter with schema and data map access
    this.dataWriter = new DataWriter(sessionId, hooks.appendData, {
      getSchema: hooks.getSchema,
      getDataMap: hooks.getDataMap,
    });

    // Create processors
    this.activeBlockProcessor = new ActiveBlockProcessor(hooks.appendBlockHistory, hooks.getDataMap);
    this.activeBlockProcessor.setDataWriter(this.dataWriter);

    this.aiProcessor = new AIProcessor(hooks.appendActionHistory, hooks.aiAction, hooks.getDataMap);
    this.aiProcessor.setDataWriter(this.dataWriter);

    this.pageProcessor = new PageProcessor(hooks.appendActionHistory, hooks.upsertPage, hooks.getDataMap);
    
    this.branchProcessor = new BranchProcessor(hooks.appendActionHistory, hooks.getDataMap);
    
    // Set cross-processor references for dependency checking
    this.activeBlockProcessor.setAIProcessorRef(this.aiProcessor);
    this.branchProcessor.setAIProcessorRef(this.aiProcessor);
    this.pageProcessor.setAIProcessorRef(this.aiProcessor);
    this.aiProcessor.setPageProcessorRef(this.pageProcessor);

    // Create ExecutionEngine with callbacks
    this.executionEngine = new ExecutionEngine({
      onStateChange: (state) => {
        callbacks.onStateChange?.(state);
      },
      onError: (error) => {
        callbacks.onError?.(error);
      },
    });

    // Create NodeFunnel
    this.nodeFunnel = new NodeFunnel(
      this.activeBlockProcessor,
      this.aiProcessor,
      this.pageProcessor,
      this.branchProcessor,
      this.executionEngine
    );

    // Set processors on ExecutionEngine
    this.executionEngine.setProcessors(
      this.activeBlockProcessor,
      this.aiProcessor,
      this.pageProcessor,
      this.branchProcessor
    );

    // Set active block callback on ActiveBlockProcessor
    this.activeBlockProcessor.setOnActiveBlockChange((activeBlock) => {
      this.currentActiveBlock = activeBlock;
      callbacks.onActiveBlockChange?.(activeBlock);
    });
  }

  async start(nodeMap: NodeMap) {
    console.log("[ PIPELINE ] SessionExecutionManager starting session:", this.sessionId, "node-map:", nodeMap["node-map-id"]);
    this.executionEngine.setNodeMap(nodeMap);
    await this.executionEngine.start(nodeMap, this.sessionId);
  }

  async resume(executionState: ExecutionState, nodeMap: NodeMap) {
    console.log("[ PIPELINE ] SessionExecutionManager resuming session:", this.sessionId, "from node:", executionState["latest-node-id"]);
    this.executionEngine.setNodeMap(nodeMap);
    await this.executionEngine.resume(executionState, nodeMap);
  }

  getActiveBlock(): ActiveBlock | null {
    return this.currentActiveBlock;
  }

  getExecutionState(): ExecutionState | null {
    return this.executionEngine.getState();
  }

  /**
   * Called by Renderer when user continues from an active block
   */
  async continue(nodeInstanceId: NodeInstanceId, data?: any) {
    await this.activeBlockProcessor.continue(nodeInstanceId, data);
  }

  /**
   * Check if a data-id is pending or processing in queues
   */
  isDataIdPending(dataId: string): boolean {
    return (
      this.aiProcessor.isDataIdPending(dataId) ||
      this.pageProcessor.isDataIdPending(dataId)
    );
  }

  /**
   * Wait reactively for a data-id to be ready (no longer pending/processing)
   */
  async waitForDataId(dataId: string, maxWaitMs: number = 30000): Promise<void> {
    const startTime = Date.now();
    while (this.isDataIdPending(dataId)) {
      if (Date.now() - startTime > maxWaitMs) {
        throw new Error(`Timeout waiting for data-id: ${dataId}`);
      }
      // Poll every 100ms
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  /**
   * Get active block processor state (for observability)
   */
  getActiveBlockProcessorState(): {
    pendingContinueResolvers: NodeInstanceId[];
    currentActiveBlock: ActiveBlock | null;
  } {
    const processor = this.activeBlockProcessor as any;
    return {
      pendingContinueResolvers: Array.from(processor.pendingContinueResolvers?.keys() || []),
      currentActiveBlock: this.currentActiveBlock,
    };
  }

  /**
   * Get AI queue state (for observability)
   */
  getAIQueueState(): Array<{
    qid: string;
    nodeInstanceId: NodeInstanceId;
    status: "pending" | "processing";
    queueOrder?: number;
    writeDataId?: string;
  }> {
    const processor = this.aiProcessor as any;
    const queue = processor.aiQueue || new Map();
    const allEntries = Array.from(queue.entries());
    const filteredEntries = allEntries.map(([qid, entry]: [string, any]) => ({
      qid,
      nodeInstanceId: entry["node-instance-id"],
      status: entry.status,
      queueOrder: entry["queue-order"],
      writeDataId: entry["write-data-id"],
    }));
    console.log("[ AI QUEUE ] getAIQueueState called:", {
      processorInstanceId: processor.instanceId,
      totalQueueSize: allEntries.length,
      filteredEntries: filteredEntries.length,
      allEntries: allEntries.map(([qid, entry]: [string, any]) => ({
        qid,
        status: entry.status,
        "node-instance-id": entry["node-instance-id"]
      }))
    });
    return filteredEntries;
  }

  /**
   * Get Page queue state (for observability)
   */
  getPageQueueState(): Array<{
    qid: string;
    nodeInstanceId: NodeInstanceId;
    status: "pending" | "processing";
    queueOrder?: number;
    pageId?: string;
  }> {
    const processor = this.pageProcessor as any;
    const queue = processor.pageQueue || new Map();
    return Array.from(queue.entries()).map(([qid, entry]: [string, any]) => ({
      qid,
      nodeInstanceId: entry["node-instance-id"],
      status: entry.status,
      queueOrder: entry["queue-order"],
      pageId: entry.action?.["page-id"],
    }));
  }
}

