import type { NodeObject, NodeInstanceId } from "../../types";
import type { ExecutionEngine } from "../executionEngine";
import type { PageProcessor as PageProcessorInterface } from "../types";
import { resolveAllInterpolations } from "../../data/interpolationHelper";
import { useAppendActionHistory } from "../../stores/actionHistoryStore";
import { useUpsertPage } from "../../stores/pageStore";
import { nanoid } from "nanoid";

export class PageProcessor implements PageProcessorInterface {
  private actionHistory: any;
  private upsertPage: any;
  private getDataMap: () => Map<string, any[]>;
  private pageQueue: Map<string, any> = new Map();
  private queueOrder = 0;

  constructor(actionHistoryHook: any, upsertPageHook: any, getDataMap: () => Map<string, any[]>) {
    this.actionHistory = actionHistoryHook;
    this.upsertPage = upsertPageHook;
    this.getDataMap = getDataMap;
  }

  setAIProcessorRef(aiProcessor: any) {
    this.aiProcessorRef = aiProcessor;
  }

  /**
   * Check if a data-id is pending or processing in queues
   */
  isDataIdPending(dataId: string): boolean {
    // Check if AI processor has this data-id pending
    if (this.aiProcessorRef?.isDataIdPending?.(dataId)) {
      return true;
    }
    
    // Page processor doesn't write to data-ids directly, but can check for page-id conflicts
    // For now, return false as page queue is by page-id, not data-id
    return false;
  }

  /**
   * Reconstruct queue from action history (for crash recovery)
   */
  reconstructQueue(actionHistory: any[]) {
    this.pageQueue.clear();

    // Sort and reduce to latest status per qid
    const pageEntries = actionHistory
      .filter((e: any) => e.action?.type === "page")
      .slice()
      .sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const latestByQid = new Map<string, any>();
    for (const entry of pageEntries) {
      const qid = entry.qid || entry.action?.["page-id"];
      if (!qid) continue;
      latestByQid.set(qid, entry);
    }

    for (const [qid, latest] of latestByQid.entries()) {
      if (latest.status === "success" || latest.status === "error") {
        continue;
      }
      this.pageQueue.set(qid, {
        "node-instance-id": latest.nodeInstanceId,
        status: latest.status,
        "queue-order": latest.queueOrder || 0,
        qid,
        action: latest.action,
      });
      if (latest.queueOrder && latest.queueOrder > this.queueOrder) {
        this.queueOrder = latest.queueOrder;
      }
    }
  }

  async process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    const nodeMap = engine.getNodeMap();
    if (!nodeMap) {
      throw new Error("Node map not available");
    }

    console.log("[ PIPELINE ] PageProcessor processing:", node["node-id"]);

    // Get all data KV entries for the session
    const dataMap = this.getDataMap();

    // Extract data dependencies from interpolation BEFORE resolution
    const { extractDataIds } = await import("../../data/dataDependencyHelper");
    const requiredDataIds = extractDataIds(node.props);
    
    // Check if any required data-ids are pending/processing
    let isBlockedByDependency = false;
    for (const dataId of requiredDataIds) {
      if (this.isDataIdPending(dataId)) {
        isBlockedByDependency = true;
        break;
      }
    }
    
    // Resolve interpolations in props (after checking dependencies)
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);

    // Extract page-id from component props
    const pageId = resolvedProps.pageId;
    if (!pageId) {
      throw new Error("Page node missing pageId in props");
    }

    // Create queue ID
    const qid = pageId;
    
    // Check for pending/processing entries with same page-id (FIFO serialization)
    const isBlockedByPageId = Array.from(this.pageQueue.values()).some(
      entry => entry.qid === qid && (entry.status === "pending" || entry.status === "processing")
    );
    
    const isBlocked = isBlockedByDependency || isBlockedByPageId;

    if (isBlocked) {
      console.log("[ PIPELINE ] PageProcessor enqueuing (blocked):", nodeInstanceId, "page-id:", pageId);
      // Queue with pending status
      this.queueOrder++;
      const queueEntry = {
        "node-instance-id": nodeInstanceId,
        status: "pending",
        "queue-order": this.queueOrder,
        qid,
        action: {
          type: "page",
          timestamp: new Date().toISOString(),
          "page-id": pageId,
          ops: resolvedProps.ops || [],
        },
      };
      
      this.pageQueue.set(qid, queueEntry);
      
      if (this.actionHistory) {
        await this.actionHistory({
          nodeInstanceId,
          status: "enqueued",
          qid,
          "queue-order": this.queueOrder,
          action: queueEntry.action,
        });
      }

      // Schedule next node if present
      const nextNodeId = node["next-node"];
      if (nextNodeId) {
        await engine.removeActiveInstance(nodeInstanceId);
        await engine.scheduleNextNode(nextNodeId);
      }

      // Wait for blocking data to be ready, then process
      await this.processQueuedAction(nodeInstanceId, node, engine);
    } else {
      // Process immediately
      console.log("[ PIPELINE ] PageProcessor executing immediately:", nodeInstanceId, "page-id:", pageId);
      await this.executePage(nodeInstanceId, pageId, resolvedProps, engine);
    }
  }

  private async executePage(
    nodeInstanceId: NodeInstanceId,
    pageId: string,
    props: any,
    engine: ExecutionEngine
  ): Promise<void> {
    console.log("[ PIPELINE ] PageProcessor executing page operations:", nodeInstanceId);

    const action = {
      type: "page" as const,
      timestamp: new Date().toISOString(),
      "page-id": pageId,
      ops: props.ops || [],
    };

    if (this.actionHistory) {
      await this.actionHistory({
        nodeInstanceId,
        status: "processing",
        qid: pageId,
        action,
      });
    }

    this.pageQueue.set(pageId, {
      "node-instance-id": nodeInstanceId,
      status: "processing",
      qid: pageId,
      action,
    });

    try {
      // Execute page operations
      const sessionId = (engine as any).getState()?.["session-id"];
      if (!sessionId) {
        throw new Error("Session ID not available");
      }

      // For each operation, update the page
      const ops = props.ops || [];
      let currentDoc = {};
      
      for (const op of ops) {
        currentDoc = await this.executePageOp(op, currentDoc);
      }

      // Write the updated doc
      if (this.upsertPage) {
        await this.upsertPage({
          sessionId,
          pageId,
          doc: currentDoc,
        });
      }

      console.log("[ PIPELINE ] PageProcessor page operations completed:", nodeInstanceId);

      // Mark success
      if (this.actionHistory) {
        await this.actionHistory({
          nodeInstanceId,
          status: "success",
          qid: pageId,
          action,
        });
      }

      // Remove from queue
      this.pageQueue.delete(pageId);

      // Complete node
      await engine.addCompletedNode(nodeInstanceId);
      await engine.updateLatestNodeId((engine as any).getState()?.["latest-node-id"]);
      await engine.removeActiveInstance(nodeInstanceId);
    } catch (error) {
      // Handle error
      if (this.actionHistory) {
        await this.actionHistory({
          nodeInstanceId,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
          qid: pageId,
          action,
        });
      }

      this.pageQueue.delete(pageId);
      await engine.removeActiveInstance(nodeInstanceId);
    }
  }

  private async executePageOp(op: any, currentDoc: any): Promise<any> {
    switch (op.op) {
      case "set":
        return this.applySet(op.path, op.value, currentDoc);
      case "upsert":
        return this.applyUpsert(op.path, op.value, currentDoc);
      case "patch":
        return this.applyPatch(op.path, op.value, currentDoc);
      case "delete":
        return this.applyDelete(op.path, currentDoc);
      default:
        throw new Error(`Unknown page operation: ${op.op}`);
    }
  }

  private applySet(path: string, value: any, doc: any): any {
    // Simple JSON pointer implementation
    const parts = path.split('/').filter(p => p);
    let current = doc;
    
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current[part]) {
        current[part] = {};
      }
      current = current[part];
    }
    
    current[parts[parts.length - 1]] = value;
    return doc;
  }

  private applyUpsert(path: string, value: any, doc: any): any {
    // Same as set for now
    return this.applySet(path, value, doc);
  }

  private applyPatch(path: string, value: any, doc: any): any {
    // Merge with existing
    const existing = this.getPathValue(path, doc);
    return this.applySet(path, { ...existing, ...value }, doc);
  }

  private applyDelete(path: string, doc: any): any {
    const parts = path.split('/').filter(p => p);
    let current = doc;
    
    for (let i = 0; i < parts.length - 1; i++) {
      current = current[parts[i]];
      if (!current) return doc;
    }
    
    delete current[parts[parts.length - 1]];
    return doc;
  }

  private getPathValue(path: string, doc: any): any {
    const parts = path.split('/').filter(p => p);
    let current = doc;
    
    for (const part of parts) {
      current = current[part];
      if (current === undefined) return undefined;
    }
    
    return current;
  }

  private async processQueuedAction(
    nodeInstanceId: NodeInstanceId,
    node: NodeObject,
    engine: ExecutionEngine
  ): Promise<void> {
    const queueEntry = Array.from(this.pageQueue.values()).find(
      entry => entry["node-instance-id"] === nodeInstanceId
    );
    
    if (!queueEntry) {
      return;
    }
    
    // Wait reactively for all data dependencies to be ready
    const { extractDataIds } = await import("../../data/dataDependencyHelper");
    const requiredDataIds = extractDataIds(node.props);
    
    // Poll until all dependencies are ready
    while (true) {
      let allReady = true;
      for (const dataId of requiredDataIds) {
        if (this.isDataIdPending(dataId)) {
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
    
    // Now resolve props and execute
    const dataMap = this.getDataMap();
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);
    
    await this.executePage(
      nodeInstanceId,
      queueEntry.qid,
      resolvedProps,
      engine
    );
  }
}

