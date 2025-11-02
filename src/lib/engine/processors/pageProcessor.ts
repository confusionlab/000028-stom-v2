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

  async process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    const nodeMap = engine.getNodeMap();
    if (!nodeMap) {
      throw new Error("Node map not available");
    }

    // Get all data KV entries for the session
    const dataMap = this.getDataMap();

    // Resolve interpolations in props
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);

    // Extract page-id from component props
    const pageId = resolvedProps.pageId;
    if (!pageId) {
      throw new Error("Page node missing pageId in props");
    }

    // Create queue ID
    const qid = pageId;
    
    // Check for pending/processing entries with same page-id
    const isBlocked = Array.from(this.pageQueue.values()).some(
      entry => entry.qid === qid && (entry.status === "pending" || entry.status === "processing")
    );

    if (isBlocked) {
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

      // Process queued action
      await this.processQueuedAction(nodeInstanceId, engine);
    } else {
      // Process immediately
      await this.executePage(nodeInstanceId, pageId, resolvedProps, engine);
    }
  }

  private async executePage(
    nodeInstanceId: NodeInstanceId,
    pageId: string,
    props: any,
    engine: ExecutionEngine
  ): Promise<void> {
    const action = {
      type: "page" as const,
      timestamp: new Date().toISOString(),
      "page-id": pageId,
      ops: props.ops || [],
    };

    if (this.actionHistory) {
      await this.actionHistory({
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

      // Mark success
      if (this.actionHistory) {
        await this.actionHistory({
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

  private async processQueuedAction(nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    const queueEntry = Array.from(this.pageQueue.values()).find(
      entry => entry["node-instance-id"] === nodeInstanceId
    );
    
    if (queueEntry) {
      await this.executePage(
        nodeInstanceId,
        queueEntry.qid,
        { ops: queueEntry.action.ops },
        engine
      );
    }
  }
}

