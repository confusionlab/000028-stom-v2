import type { NodeObject, NodeInstanceId } from "../../types";
import type { ExecutionEngine } from "../executionEngine";
import type { AIProcessor as AIProcessorInterface } from "../types";
import { resolveAllInterpolations } from "../../data/interpolationHelper";
import { useAppendActionHistory } from "../../stores/actionHistoryStore";
import { useAIAction } from "../../stores/aiActionStore";
import { nanoid } from "nanoid";
import { DataWriter } from "../../data/dataWriter";
import { DEFAULT_AI_MODEL } from "../../config";

/**
 * Strips markdown formatting from a string, particularly for AI responses
 * that may include bold (**text**), italic (*text*), or other formatting
 */
function stripMarkdown(text: string): string {
  if (typeof text !== "string") {
    return text;
  }
  
  // Remove markdown bold: **text** (handles the most common case)
  // Process this first since ** contains *
  text = text.replace(/\*\*([^*]+?)\*\*/g, "$1");
  text = text.replace(/__([^_]+?)__/g, "$1");
  
  // Remove markdown italic: *text* (single asterisks, already processed ** above)
  text = text.replace(/\*([^*]+?)\*/g, "$1");
  text = text.replace(/_([^_]+?)_/g, "$1");
  
  // Remove markdown code: `text`
  text = text.replace(/`([^`]+)`/g, "$1");
  
  // Remove markdown headers: # text (at start of line)
  text = text.replace(/^#+\s+/gm, "");
  
  // Trim whitespace
  return text.trim();
}

export class AIProcessor implements AIProcessorInterface {
  public instanceId: string = nanoid();
  private actionHistory: any;
  private aiAction: any;
  private dataWriter: DataWriter | null = null;
  private getDataMap: () => Map<string, any[]>;
  private aiQueue: Map<string, any> = new Map();
  private queueOrder = 0;
  
  // Track write-data-ids by base data-id for dependency checking
  private writeDataIdMap: Map<string, string[]> = new Map(); // base data-id → array of write-data-ids
  private pageProcessorRef: any = null; // Reference to Page processor for cross-queue checking

  constructor(actionHistoryHook: any, aiActionHook: any, getDataMap: () => Map<string, any[]>) {
    this.actionHistory = actionHistoryHook;
    this.aiAction = aiActionHook;
    this.getDataMap = getDataMap;
  }

  setDataWriter(dataWriter: DataWriter) {
    this.dataWriter = dataWriter;
  }

  setPageProcessorRef(pageProcessor: any) {
    this.pageProcessorRef = pageProcessor;
  }

  async process(node: NodeObject, nodeInstanceId: NodeInstanceId, engine: ExecutionEngine): Promise<void> {
    const nodeMap = engine.getNodeMap();
    if (!nodeMap) {
      throw new Error("Node map not available");
    }

    console.log("[ PIPELINE ] AIProcessor processing:", node["node-id"], "write-data-id:", node["write-data-id"]);

    // Get all data KV entries for the session
    const dataMap = this.getDataMap();

    // Extract data dependencies from interpolation BEFORE resolution
    // This gets the actual data-ids referenced in the interpolation strings
    const { extractDataIds } = await import("../../data/dataDependencyHelper");
    const requiredDataIds = extractDataIds(node.props);
    
    // Extract write-data-id for queue serialization
    const writeDataId = node["write-data-id"];
    
    // Check if any required data-ids are pending/processing in queues
    // Check both AI and Page queues (Page processor can also read data)
    let isBlockedByDependency = false;
    for (const dataId of requiredDataIds) {
      if (this.isDataIdPending(dataId) || 
          this.pageProcessorRef?.isDataIdPending?.(dataId)) {
        isBlockedByDependency = true;
        break;
      }
    }
    
    // Resolve interpolations in props (after checking dependencies)
    const resolvedProps = resolveAllInterpolations(node.props, dataMap);
    
    // Create queue ID
    const qid = writeDataId ? `${nodeInstanceId}:${writeDataId}` : nodeInstanceId;
    
    // Check for pending/processing entries with same write-data-id (FIFO serialization)
    const isBlockedByWriteDataId = writeDataId && Array.from(this.aiQueue.values()).some(
      entry => {
        const entryWriteDataId = entry["write-data-id"];
        return entryWriteDataId && 
               entryWriteDataId === writeDataId &&
               (entry.status === "pending" || entry.status === "processing");
      }
    );
    
    const isBlocked = isBlockedByDependency || isBlockedByWriteDataId;
    
    // Track write-data-id for dependency checking
    if (writeDataId) {
      const baseDataId = writeDataId.split(/[\[\.]/)[0];
      const writeIds = this.writeDataIdMap.get(baseDataId) || [];
      if (!writeIds.includes(writeDataId)) {
        writeIds.push(writeDataId);
        this.writeDataIdMap.set(baseDataId, writeIds);
      }
    }

    if (isBlocked) {
      console.log("[ PIPELINE ] AIProcessor enqueuing (blocked):", nodeInstanceId, "write-data-id:", writeDataId);
      // Queue with pending status
      this.queueOrder++;
      
      // Build request (handle ai-modular specially)
      const isModular = node.component === "ai-modular" || node.component.startsWith("ai-modular@");
      let userPrompt = resolvedProps.userPrompt || "";
      let systemPromptTemplate = resolvedProps.systemPromptTemplate || "process";
      let vars = { ...(resolvedProps.vars || {}) };
      
      if (isModular) {
        systemPromptTemplate = "ai-modular";
        const context = resolvedProps.context || "";
        const operations = resolvedProps.operations || {};
        
        let promptParts = [];
        if (context) {
          promptParts.push(`Context:\n${context}`);
        }
        
        promptParts.push("\nOperations to perform:");
        
        for (const [key, op] of Object.entries(operations)) {
          const operation = op as any;
          if (operation.type === "select") {
            promptParts.push(`\n- ${key} (SELECT): ${operation.prompt}`);
            promptParts.push(`  Available options:`);
            operation.options.forEach((opt: string, idx: number) => {
              promptParts.push(`    ${idx + 1}. "${opt}"`);
            });
            promptParts.push(`  IMPORTANT: Return the EXACT option string (one of the quoted strings above), not the number or description.`);
          } else if (operation.type === "process") {
            promptParts.push(`\n- ${key} (PROCESS): ${operation.prompt}`);
          }
        }
        
        promptParts.push("\n\nReturn a JSON object with keys matching each operation name (the keys listed above).");
        promptParts.push("For SELECT operations, return the exact option string (must match one of the quoted options exactly).");
        userPrompt = promptParts.join("\n");
      } else {
        if (resolvedProps.options && Array.isArray(resolvedProps.options)) {
          vars.options = resolvedProps.options;
        }
      }
      
      const queueEntry = {
        "node-instance-id": nodeInstanceId,
        status: "pending",
        "queue-order": this.queueOrder,
        "write-data-id": writeDataId,
        action: {
          type: "ai",
          timestamp: new Date().toISOString(),
          request: {
            "user-prompt": userPrompt,
            "system-prompt-template": systemPromptTemplate,
            vars: vars,
            model: resolvedProps.model || DEFAULT_AI_MODEL,
            "write-data-id": writeDataId || undefined,
          },
        },
      };
      
      this.aiQueue.set(qid, queueEntry);
      console.log("[ AI QUEUE ] Added to queue:", {
        instanceId: this.instanceId,
        qid,
        status: "pending",
        queueSize: this.aiQueue.size,
        queueEntries: Array.from(this.aiQueue.keys())
      });
      
      if (this.actionHistory) {
        await this.actionHistory({
          nodeInstanceId,
          status: "enqueued",
          qid,
          queueOrder: this.queueOrder,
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
      console.log("[ PIPELINE ] AIProcessor executing immediately:", nodeInstanceId);
      
      // Schedule next node right away so downstream can proceed; AI will finish asynchronously
      const nextNodeId = node["next-node"];
      if (nextNodeId) {
        await engine.removeActiveInstance(nodeInstanceId);
        // Schedule next node without awaiting - let it run concurrently with AI execution
        // This allows downstream nodes to proceed while AI processes in background
        engine.scheduleNextNode(nextNodeId).catch((error) => {
          console.error("[ PIPELINE ] Error scheduling next node:", error);
        });
      }
      
      // Execute AI immediately (runs concurrently with next node if scheduled)
      // Don't await the scheduleNextNode above - we want both to run in parallel
      this.executeAI(node, nodeInstanceId, resolvedProps, engine, true).catch((error) => {
        console.error("[ PIPELINE ] Error executing AI:", error);
      });
    }
  }

  private async executeAI(
    node: NodeObject,
    nodeInstanceId: NodeInstanceId,
    props: any,
    engine: ExecutionEngine,
    nextNodeAlreadyScheduled: boolean = false
  ): Promise<void> {
    const qid = node["write-data-id"] 
      ? `${nodeInstanceId}:${node["write-data-id"]}` 
      : nodeInstanceId;

    console.log("[ PIPELINE ] AIProcessor executing AI action:", nodeInstanceId);

    // Check if this is ai-modular component
    const isModular = node.component === "ai-modular" || node.component.startsWith("ai-modular@");
    
    let userPrompt = props.userPrompt || "";
    let systemPromptTemplate = props.systemPromptTemplate || "process";
    let vars = { ...(props.vars || {}) };
    let outputSchema = props.outputSchema;

    // Handle ai-modular component
    if (isModular) {
      systemPromptTemplate = "ai-modular";
      const context = props.context || "";
      const operations = props.operations || {};
      
      // Build combined user prompt
      let promptParts = [];
      if (context) {
        promptParts.push(`Context:\n${context}`);
      }
      
      promptParts.push("\nOperations to perform:");
      
      // Build output schema dynamically from operations
      const outputSchemaProperties: any = {};
      
      for (const [key, op] of Object.entries(operations)) {
        const operation = op as any;
        if (operation.type === "select") {
          promptParts.push(`\n- ${key} (SELECT): ${operation.prompt}`);
          promptParts.push(`  Available options:`);
          operation.options.forEach((opt: string, idx: number) => {
            promptParts.push(`    ${idx + 1}. "${opt}"`);
          });
          promptParts.push(`  IMPORTANT: Return the EXACT option string (one of the quoted strings above), not the number or description.`);
          outputSchemaProperties[key] = {
            type: "string",
            description: `Selected option for ${key}. Must be one of: ${operation.options.join(", ")}`,
            enum: operation.options
          };
        } else if (operation.type === "process") {
          promptParts.push(`\n- ${key} (PROCESS): ${operation.prompt}`);
          outputSchemaProperties[key] = {
            type: "string",
            description: `Processed output for ${key}`
          };
        }
      }
      
      promptParts.push("\n\nReturn a JSON object with keys matching each operation name (the keys listed above).");
      promptParts.push("For SELECT operations, return the exact option string (must match one of the quoted options exactly).");
      
      userPrompt = promptParts.join("\n");
      
      // Build output schema
      outputSchema = {
        type: "object",
        properties: outputSchemaProperties,
        required: Object.keys(outputSchemaProperties),
        additionalProperties: false
      };
      
      console.log("[ PIPELINE ] AIProcessor ai-modular setup:", {
        contextLength: context.length,
        operationCount: Object.keys(operations).length,
        outputSchemaKeys: Object.keys(outputSchemaProperties)
      });
    } else {
      // Standard AI components (ai-process, ai-select)
      if (props.options && Array.isArray(props.options)) {
        vars.options = props.options;
      }
    }

    // Mark as processing
    const action = {
      type: "ai" as const,
      timestamp: new Date().toISOString(),
      request: {
        "user-prompt": userPrompt,
        "system-prompt-template": systemPromptTemplate,
        vars: vars,
        model: props.model || DEFAULT_AI_MODEL,
        "write-data-id": node["write-data-id"] || undefined,
      },
    };

    if (this.actionHistory) {
      await this.actionHistory({
        nodeInstanceId,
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
    console.log("[ AI QUEUE ] Set status to processing:", {
      instanceId: this.instanceId,
      qid,
      status: "processing",
      queueSize: this.aiQueue.size,
      queueEntries: Array.from(this.aiQueue.keys())
    });

    try {
      // Call AI action - convert kebab-case to camelCase for Convex action
      const response = await this.aiAction({
        request: {
          userPrompt: action.request["user-prompt"],
          systemPromptTemplate: action.request["system-prompt-template"],
          vars: action.request.vars,
          model: action.request.model,
        },
        outputSchema,
      });

      console.log("[ PIPELINE ] AIProcessor AI action completed:", nodeInstanceId);

      // Validate and write data
      if (node["write-data-id"] && this.dataWriter) {
        // For string output schemas, generateObject may return the string directly or wrapped
        // Extract the actual string value if needed
        let writeData;
        if (outputSchema && outputSchema.type === "string") {
          // If outputSchema is a string type, the response.json should be the string directly
          // But generateObject might wrap it, so handle both cases
          if (typeof response.json === "string") {
            writeData = response.json;
          } else if (response.json && typeof response.json === "object") {
            // If wrapped, try to extract (though this shouldn't happen with string schema)
            writeData = Object.values(response.json)[0] || response.json;
          } else {
            writeData = response.json;
          }
          
          // Strip markdown formatting from string responses (AI models sometimes add **bold** etc.)
          if (typeof writeData === "string") {
            writeData = stripMarkdown(writeData);
          }
        } else {
          writeData = outputSchema ? response.json : response.rawText;
        }
        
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
          nodeInstanceId,
          status: "success",
          qid,
          action: {
            ...action,
            response,
          },
        });
      }

      // Remove from queue and update write-data-id tracking
      console.log("[ AI QUEUE ] Deleting from queue before remove:", {
        instanceId: this.instanceId,
        qid,
        queueSize: this.aiQueue.size,
        queueEntries: Array.from(this.aiQueue.keys()),
        hasEntry: this.aiQueue.has(qid)
      });
      this.aiQueue.delete(qid);
      console.log("[ AI QUEUE ] Deleted from queue after remove:", {
        instanceId: this.instanceId,
        qid,
        queueSize: this.aiQueue.size,
        queueEntries: Array.from(this.aiQueue.keys())
      });
      if (node["write-data-id"]) {
        const baseDataId = node["write-data-id"].split(/[\[\.]/)[0];
        const writeIds = this.writeDataIdMap.get(baseDataId) || [];
        this.writeDataIdMap.set(
          baseDataId,
          writeIds.filter(id => id !== node["write-data-id"])
        );
      }

      // Complete node
      await engine.addCompletedNode(nodeInstanceId);
      await engine.updateLatestNodeId(node["node-id"]);
      await engine.removeActiveInstance(nodeInstanceId);

      // Schedule next node if present (unless it was already scheduled when enqueued)
      if (!nextNodeAlreadyScheduled) {
        const nextNodeId = node["next-node"];
        if (nextNodeId) {
          await engine.scheduleNextNode(nextNodeId);
        } else {
          // No next node - session completed
          console.log("[ PIPELINE ] AIProcessor session completed, no next node");
          await engine.updateStatus("completed");
        }
      }
    } catch (error) {
      // Handle error
      if (this.actionHistory) {
        await this.actionHistory({
          nodeInstanceId,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
          qid,
          action,
        });
      }

      console.log("[ AI QUEUE ] Deleting from queue on error:", {
        instanceId: this.instanceId,
        qid,
        queueSize: this.aiQueue.size,
        queueEntries: Array.from(this.aiQueue.keys())
      });
      this.aiQueue.delete(qid);
      console.log("[ AI QUEUE ] Deleted from queue after error:", {
        instanceId: this.instanceId,
        qid,
        queueSize: this.aiQueue.size,
        queueEntries: Array.from(this.aiQueue.keys())
      });
      
      // Remove write-data-id from tracking map on error as well
      if (node["write-data-id"]) {
        const baseDataId = node["write-data-id"].split(/[\[\.]/)[0];
        const writeIds = this.writeDataIdMap.get(baseDataId) || [];
        this.writeDataIdMap.set(
          baseDataId,
          writeIds.filter(id => id !== node["write-data-id"])
        );
      }
      
      await engine.removeActiveInstance(nodeInstanceId);
    }
  }

  /**
   * Check if a data-id is pending or processing in the AI queue
   */
  isDataIdPending(dataId: string): boolean {
    const baseDataId = dataId.split(/[\[\.]/)[0];
    
    // First check writeDataIdMap - if a write-data-id is tracked, it means something is writing to it
    // This covers both enqueued items and items that are executing immediately but haven't created queue entry yet
    const writeIds = this.writeDataIdMap.get(baseDataId) || [];
    if (writeIds.length > 0) {
      // Check if any of those write-data-ids have pending/processing entries in queue
      for (const writeDataId of writeIds) {
        // Try to find queue entry by matching write-data-id
        for (const entry of this.aiQueue.values()) {
          if (entry["write-data-id"] === writeDataId && 
              (entry.status === "pending" || entry.status === "processing")) {
            return true;
          }
        }
      }
      // If write-data-id is tracked but not in queue yet, it means it's being processed immediately
      // We should wait for it (this handles the race condition where writeDataIdMap is set before queue entry)
      // Note: writeIds.length > 0 means at least one write operation is in progress
      return true;
    }
    
    // Also check direct queue entries (in case they're not in writeDataIdMap yet)
    for (const entry of this.aiQueue.values()) {
      if (entry.status === "pending" || entry.status === "processing") {
        if (entry["write-data-id"]) {
          const entryBaseDataId = entry["write-data-id"].split(/[\[\.]/)[0];
          if (entryBaseDataId === baseDataId) {
            return true;
          }
        }
      }
    }
    
    return false;
  }

  /**
   * Reconstruct queue from action history (for crash recovery)
   */
  reconstructQueue(actionHistory: any[]) {
    console.log("[ AI QUEUE ] reconstructQueue called with history:", actionHistory.length, "entries");
    this.aiQueue.clear();
    this.writeDataIdMap.clear();

    // Sort by timestamp ascending to process in chronological order
    const aiEntries = actionHistory
      .filter((e: any) => e.action?.type === "ai")
      .slice()
      .sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    // Reduce to latest status per qid
    const latestByQid = new Map<string, any>();
    for (const entry of aiEntries) {
      const qid = entry.qid || entry.nodeInstanceId;
      if (!qid) continue;
      latestByQid.set(qid, entry);
    }

    // Only reconstruct entries whose latest status is still enqueued/processing
    let reconstructed = 0;
    for (const [qid, latest] of latestByQid.entries()) {
      if (latest.status === "success" || latest.status === "error") {
        // Skip completed entries
        continue;
      }
      // Enqueued/processing: restore into queue
      this.aiQueue.set(qid, {
        "node-instance-id": latest.nodeInstanceId,
        status: latest.status,
        "queue-order": latest.queueOrder || 0,
        action: latest.action,
        "write-data-id": latest.action?.request?.["write-data-id"],
      });

      // Track write-data-id for dependency checks
      const writeDataId = latest.action?.request?.["write-data-id"];
      if (writeDataId) {
        const baseDataId = writeDataId.split(/[\[\.]/)[0];
        const writeIds = this.writeDataIdMap.get(baseDataId) || [];
        if (!writeIds.includes(writeDataId)) {
          writeIds.push(writeDataId);
        }
        this.writeDataIdMap.set(baseDataId, writeIds);
      }

      // Update queue order watermark
      if (latest.queueOrder && latest.queueOrder > this.queueOrder) {
        this.queueOrder = latest.queueOrder;
      }
      reconstructed++;
    }

    console.log("[ AI QUEUE ] reconstructQueue complete:", {
      reconstructed,
      queueSize: this.aiQueue.size,
      queueEntries: Array.from(this.aiQueue.keys())
    });
  }

  private async processQueuedAction(
    nodeInstanceId: NodeInstanceId,
    node: NodeObject,
    engine: ExecutionEngine
  ): Promise<void> {
    const queueEntry = Array.from(this.aiQueue.values()).find(
      entry => entry["node-instance-id"] === nodeInstanceId
    );
    
    if (!queueEntry) {
      return;
    }
    
    // Wait reactively for all data dependencies to be ready
    const { extractDataIds } = await import("../../data/dataDependencyHelper");
    const requiredDataIds = extractDataIds(node.props);
    
    // Poll until all dependencies are ready (check both AI and Page queues)
    while (true) {
      let allReady = true;
      for (const dataId of requiredDataIds) {
        if (this.isDataIdPending(dataId) || 
            this.pageProcessorRef?.isDataIdPending?.(dataId)) {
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
    
    // Next node was already scheduled when enqueued, so pass true
    await this.executeAI(node, nodeInstanceId, resolvedProps, engine, true);
  }
}

