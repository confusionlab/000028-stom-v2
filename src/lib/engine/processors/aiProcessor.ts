import type { NodeObject, NodeInstanceId } from "../../types";
import type { ExecutionEngine } from "../executionEngine";
import type { AIProcessor as AIProcessorInterface } from "../types";
import { resolveAllInterpolations } from "../../data/interpolationHelper";
import { useAppendActionHistory } from "../../stores/actionHistoryStore";
import { useAIAction } from "../../stores/aiActionStore";
import { nanoid } from "nanoid";
import { DataWriter } from "../../data/dataWriter";

export class AIProcessor implements AIProcessorInterface {
  private actionHistory: any;
  private aiAction: any;
  private dataWriter: DataWriter | null = null;
  private getDataMap: () => Map<string, any[]>;
  private aiQueue: Map<string, any> = new Map();
  private queueOrder = 0;

  constructor(actionHistoryHook: any, aiActionHook: any, getDataMap: () => Map<string, any[]>) {
    this.actionHistory = actionHistoryHook;
    this.aiAction = aiActionHook;
    this.getDataMap = getDataMap;
  }

  setDataWriter(dataWriter: DataWriter) {
    this.dataWriter = dataWriter;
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

    // Extract write-data-id for queue serialization
    const writeDataId = node["write-data-id"];
    
    // Create queue ID
    const qid = writeDataId ? `${nodeInstanceId}:${writeDataId}` : nodeInstanceId;
    
    // Check for pending/processing entries with same write-data-id
    const isBlocked = writeDataId && Array.from(this.aiQueue.values()).some(
      entry => entry.status === "pending" || entry.status === "processing"
    );

    if (isBlocked) {
      // Queue with pending status
      this.queueOrder++;
      const queueEntry = {
        "node-instance-id": nodeInstanceId,
        status: "pending",
        "queue-order": this.queueOrder,
        action: {
          type: "ai",
          timestamp: new Date().toISOString(),
          request: {
            "user-prompt": resolvedProps.userPrompt || "",
            "system-prompt-template": resolvedProps.systemPromptTemplate || "process",
            vars: resolvedProps.vars || {},
            model: resolvedProps.model || "gpt-4o-mini",
          },
        },
      };
      
      this.aiQueue.set(qid, queueEntry);
      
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

      // Wait for blocking data to be ready, then process
      // In full implementation, this would reactively wait
      await this.processQueuedAction(nodeInstanceId, engine);
    } else {
      // Process immediately
      await this.executeAI(node, nodeInstanceId, resolvedProps, engine);
    }
  }

  private async executeAI(
    node: NodeObject,
    nodeInstanceId: NodeInstanceId,
    props: any,
    engine: ExecutionEngine
  ): Promise<void> {
    const qid = node["write-data-id"] 
      ? `${nodeInstanceId}:${node["write-data-id"]}` 
      : nodeInstanceId;

    // Mark as processing
    const action = {
      type: "ai" as const,
      timestamp: new Date().toISOString(),
      request: {
        "user-prompt": props.userPrompt || "",
        "system-prompt-template": props.systemPromptTemplate || "process",
        vars: props.vars || {},
        model: props.model || "gpt-4o-mini",
      },
    };

    if (this.actionHistory) {
      await this.actionHistory({
        status: "processing",
        qid,
        action,
      });
    }

    this.aiQueue.set(qid, {
      "node-instance-id": nodeInstanceId,
      status: "processing",
      action,
    });

    try {
      // Call AI action
      const outputSchema = props.outputSchema;
      const response = await this.aiAction({
        request: action.request,
        outputSchema,
      });

      // Validate and write data
      if (node["write-data-id"] && this.dataWriter) {
        const writeData = outputSchema ? response.json : response.rawText;
        // Schema reference for AI output: component-id@version:outputSchema
        const schemaRef = `${node.component}@${node["component-version"]}:outputSchema`;
        await this.dataWriter.writeData(
          node["write-data-id"],
          schemaRef,
          nodeInstanceId,
          writeData
        );
      }

      // Mark success
      if (this.actionHistory) {
        await this.actionHistory({
          status: "success",
          qid,
          action: {
            ...action,
            response,
          },
        });
      }

      // Remove from queue
      this.aiQueue.delete(qid);

      // Complete node
      await engine.addCompletedNode(nodeInstanceId);
      await engine.updateLatestNodeId(node.nodeId);
      await engine.removeActiveInstance(nodeInstanceId);
    } catch (error) {
      // Handle error
      if (this.actionHistory) {
        await this.actionHistory({
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
          qid,
          action,
        });
      }

      this.aiQueue.delete(qid);
      await engine.removeActiveInstance(nodeInstanceId);
    }
  }

  private async processQueuedAction(nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    // In full implementation, this would wait for blocking data
    // For now, just execute immediately
    const queueEntry = Array.from(this.aiQueue.values()).find(
      entry => entry["node-instance-id"] === nodeInstanceId
    );
    
    if (queueEntry) {
      await this.executeAI(
        {} as NodeObject, // Would need to get node from engine
        nodeInstanceId,
        {},
        engine
      );
    }
  }
}

