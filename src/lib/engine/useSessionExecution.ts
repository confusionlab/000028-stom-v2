"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { SessionExecutionManager } from "./sessionExecutionManager";
import { useAppendBlockHistory } from "../stores/blockHistoryStore";
import { useAppendActionHistory } from "../stores/actionHistoryStore";
import { useAIAction } from "../stores/aiActionStore";
import { useUpsertPage } from "../stores/pageStore";
import { useAppendData } from "../stores/dataKVStore";
import { useExecutionState, useUpdateExecutionState, useCreateExecutionState } from "../stores/executionStateStore";
import { useAllData } from "../stores/dataKVStore";
import { useAllComponents } from "../stores/componentRegistryStore";
import { useActionHistory } from "../stores/actionHistoryStore";
import type { NodeMap, ExecutionState, ActiveBlock, NodeInstanceId, SessionId } from "../types";

export function useSessionExecution(sessionId: SessionId) {
  const [activeBlock, setActiveBlock] = useState<ActiveBlock | null>(null);
  const [executionState, setExecutionState] = useState<ExecutionState | null>(null);
  const [nodeMap, setNodeMap] = useState<NodeMap | null>(null);
  const [activeBlockProcessorState, setActiveBlockProcessorState] = useState<{
    pendingContinueResolvers: NodeInstanceId[];
    currentActiveBlock: ActiveBlock | null;
  } | null>(null);
  const [aiQueueState, setAiQueueState] = useState<any[]>([]);
  const [pageQueueState, setPageQueueState] = useState<any[]>([]);
  const managerRef = useRef<SessionExecutionManager | null>(null);
  const [managerReady, setManagerReady] = useState(false);

  // LOCAL RUNTIME STORES (separate from Convex)
  // These are the source of truth during runtime execution
  const runtimeDataRef = useRef<Map<string, any[]>>(new Map());
  const runtimeBlockHistoryRef = useRef<any[]>([]);
  const runtimeActionHistoryRef = useRef<any[]>([]);
  const runtimeExecutionStateRef = useRef<ExecutionState | null>(null);

  // Get hooks
  const appendBlockHistory = useAppendBlockHistory();
  const appendActionHistory = useAppendActionHistory();
  const aiAction = useAIAction();
  const upsertPage = useUpsertPage();
  const appendData = useAppendData();
  const updateExecutionState = useUpdateExecutionState(sessionId);
  const createExecutionState = useCreateExecutionState();
  const persistedExecutionState = useExecutionState(sessionId);
  const allData = useAllData(sessionId); // Only used for initial restore
  const allComponents = useAllComponents();
  const actionHistory = useActionHistory(sessionId);

  // AUTOSAVE: 30-second throttled save to Convex
  const autosaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSaveRef = useRef<number>(0);
  const PENDING_CHANGES_REF = useRef<Set<string>>(new Set()); // Track which stores have pending changes

  const performAutosave = useCallback(async () => {
    if (!sessionId || sessionId === "new") return;
    
    try {
      // Save Execution State if changed (mutable, uses throttled autosave)
      if (PENDING_CHANGES_REF.current.has('executionState') && runtimeExecutionStateRef.current) {
        await updateExecutionState({
          latestNodeId: runtimeExecutionStateRef.current["latest-node-id"],
          status: runtimeExecutionStateRef.current.status,
          completedNodes: runtimeExecutionStateRef.current["completed-nodes"],
          activeInstances: runtimeExecutionStateRef.current["active-instances"],
          error: runtimeExecutionStateRef.current.error,
        });
      }
      
      lastSaveRef.current = Date.now();
      PENDING_CHANGES_REF.current.clear();
    } catch (error) {
      console.error("Autosave failed:", error);
    }
  }, [sessionId, updateExecutionState]);

  const scheduleAutosave = useCallback(() => {
    const now = Date.now();
    const timeSinceLastSave = now - lastSaveRef.current;
    const MIN_SAVE_INTERVAL = 30000; // 30 seconds
    
    // Clear existing timeout if any
    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current);
    }
    
    if (timeSinceLastSave >= MIN_SAVE_INTERVAL) {
      // Save immediately if enough time has passed
      performAutosave();
    } else {
      // Schedule save for when enough time has passed
      const delay = MIN_SAVE_INTERVAL - timeSinceLastSave;
      autosaveTimeoutRef.current = setTimeout(() => {
        performAutosave();
      }, delay);
    }
  }, [performAutosave]);

  // Force immediate save (bypasses throttle, used when navigating away)
  const forceSave = useCallback(async () => {
    if (!sessionId || sessionId === "new") return;
    
    // Clear any pending scheduled save
    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current);
      autosaveTimeoutRef.current = null;
    }
    
    // Save immediately if there are pending changes
    if (PENDING_CHANGES_REF.current.size > 0) {
      await performAutosave();
    }
  }, [sessionId, performAutosave]);

  // Load node map from execution state snapshot (for resume) or wait for template loading
  useEffect(() => {
    if (persistedExecutionState?.nodeMapSnapshot) {
      // Use the snapshot from execution state (immutable snapshot) - this is the correct approach
      const snapshot = persistedExecutionState.nodeMapSnapshot;
      const restoredNodeMap: NodeMap = {
        "node-map-id": snapshot.nodeMapId,
        "first-node": snapshot.firstNode,
        nodes: snapshot.nodes,
        metadata: snapshot.metadata,
      };
      setNodeMap(restoredNodeMap);
    }
  }, [persistedExecutionState]);

  // Helper function to set node map from template (called by session page for new sessions)
  const setNodeMapFromTemplate = useCallback((templateNodeMap: NodeMap) => {
    // Only set if we don't have a node map from execution state
    if (!nodeMap && !persistedExecutionState) {
      setNodeMap(templateNodeMap);
    }
  }, [nodeMap, persistedExecutionState]);

  // SYNC ALL RUNTIME STORES from Convex (only on initial load/resume)
  useEffect(() => {
    if (!allData || !persistedExecutionState) return;
    
    // Populate runtime data store from Convex for initial state
    runtimeDataRef.current.clear();
    allData.forEach((dataKV) => {
      const instances = dataKV.instances.map(inst => inst.data);
      runtimeDataRef.current.set(dataKV.dataId, instances);
    });
    
    // TODO: Load block history from Convex query when available
    runtimeBlockHistoryRef.current = [];
    
    // TODO: Load action history from Convex query when available
    runtimeActionHistoryRef.current = [];
    
    // Populate runtime execution state from Convex
    runtimeExecutionStateRef.current = {
      "session-id": sessionId,
      "node-map-id": persistedExecutionState.nodeMapSnapshot.nodeMapId,
      "started-at": new Date().toISOString(),
      "latest-node-id": persistedExecutionState.latestNodeId || undefined,
      status: persistedExecutionState.status,
      "completed-nodes": persistedExecutionState.completedNodes,
      "active-instances": persistedExecutionState.activeInstances,
      error: persistedExecutionState.error,
    };
  }, [allData, persistedExecutionState, sessionId]);

  // Track if execution has been initialized to prevent re-initialization
  const executionInitializedRef = useRef<{ sessionId: SessionId; nodeMapId: string } | null>(null);

  // Initialize SessionExecutionManager
  useEffect(() => {
    if (!sessionId || sessionId === "new") return;
    if (!nodeMap) return;

    // Check if we've already initialized execution for this session/nodeMap combination
    const initializationKey = { sessionId, nodeMapId: nodeMap["node-map-id"] };
    if (
      executionInitializedRef.current &&
      executionInitializedRef.current.sessionId === initializationKey.sessionId &&
      executionInitializedRef.current.nodeMapId === initializationKey.nodeMapId
    ) {
      // Already initialized, don't recreate manager
      return;
    }

    // Create schema resolver function
    const getSchema = async (schemaRef: string): Promise<any | null> => {
      // Schema ref format: "component-id@version" (defaults to inputDataSchema for inputs)
      // For AI: "component-id@version:outputSchema"
      // For Input: "component-id@version" (implies inputDataSchema)
      
      if (!allComponents) return null;
      
      const parts = schemaRef.split(":");
      const componentKey = parts[0];
      const schemaType = parts[1]; // "outputSchema" or undefined
      
      // Find component in registry
      const component = allComponents.find(
        (c) => c.componentKey === componentKey
      );
      
      if (!component) return null;
      
      // Extract schema type if specified
      if (schemaType === "outputSchema") {
        return component.capabilities?.usesAI?.outputSchema || null;
      }
      
      // Default to inputDataSchema for input nodes
      return component.inputDataSchema || null;
    };

    const hooks = {
      getDataMap: () => {
        // Return runtime data store (always current, separate from Convex reads)
        return runtimeDataRef.current;
      },
      getSchema,
      appendBlockHistory: async (params: {
        nodeInstanceId: NodeInstanceId;
        type: "display" | "input";
        component: string;
        props: Record<string, any>;
      }) => {
        // Add to local runtime store
        const entry = {
          ...params,
          timestamp: new Date().toISOString(),
        };
        runtimeBlockHistoryRef.current.push(entry);
        
        // Append-only stores: save immediately (no throttling needed)
        await appendBlockHistory({
          sessionId: sessionId as any,
          ...params,
        });
      },
      appendActionHistory: async (params: {
        nodeInstanceId?: NodeInstanceId;
        status: "enqueued" | "processing" | "success" | "error";
        error?: string;
        qid?: string;
        queueOrder?: number;
        action: any;
      }) => {
        // nodeInstanceId should always be provided by processors
        if (!params.nodeInstanceId) {
          console.warn("appendActionHistory called without nodeInstanceId");
          return;
        }
        
        // Add to local runtime store
        const entry = {
          ...params,
          timestamp: new Date().toISOString(),
        };
        runtimeActionHistoryRef.current.push(entry);
        
        // Append-only stores: save immediately (no throttling needed)
        await appendActionHistory({
          sessionId: sessionId as any,
          nodeInstanceId: params.nodeInstanceId,
          status: params.status,
          error: params.error,
          qid: params.qid,
          queueOrder: params.queueOrder,
          action: params.action,
        });
      },
      aiAction: async (params: { request: any; outputSchema?: any }) => {
        return await aiAction(params);
      },
      upsertPage: async (params: { sessionId: SessionId; pageId: string; doc: any }) => {
        await upsertPage({
          ...params,
          sessionId: params.sessionId as any,
        });
      },
      appendData: async (params: {
        sessionId: SessionId;
        dataId: string;
        schemaRef: string;
        nodeInstanceId: NodeInstanceId;
        data: any;
      }) => {
        // Update local runtime data store immediately
        const existingInstances = runtimeDataRef.current.get(params.dataId) || [];
        const newInstances = [...existingInstances, params.data];
        runtimeDataRef.current.set(params.dataId, newInstances);
        
        // Append-only stores: save immediately (no throttling needed)
        await appendData({
          ...params,
          sessionId: params.sessionId as any,
        });
      },
    };

    const manager = new SessionExecutionManager(
      sessionId,
      hooks,
      {
        onActiveBlockChange: (block) => {
          setActiveBlock(block);
        },
        onStateChange: async (state) => {
          setExecutionState(state);
          // Update local runtime store
          runtimeExecutionStateRef.current = state;
          // Mark as changed and schedule autosave
          PENDING_CHANGES_REF.current.add('executionState');
          scheduleAutosave();
        },
        onError: (error) => {
          console.error("Session execution error:", error);
        },
      }
    );

    managerRef.current = manager;
    // Immediately mark manager as ready for polling
    setManagerReady(true);

    // Load or start execution
    if (persistedExecutionState) {
      // Reconstruct queues from action history before resuming (crash recovery)
      if (actionHistory && actionHistory.history && actionHistory.history.length > 0) {
        const aiProcessor = (manager as any).aiProcessor;
        if (aiProcessor?.reconstructQueue) {
          aiProcessor.reconstructQueue(actionHistory.history);
        }
        
        const pageProcessor = (manager as any).pageProcessor;
        if (pageProcessor?.reconstructQueue) {
          pageProcessor.reconstructQueue(actionHistory.history);
        }
      }
      
      // Resume existing execution - use snapshot from execution state
      // Convert Convex execution state to ExecutionState format
      const executionState: ExecutionState = {
        "session-id": sessionId,
        "node-map-id": persistedExecutionState.nodeMapSnapshot.nodeMapId,
        "started-at": new Date().toISOString(), // TODO: Get from session
        "latest-node-id": persistedExecutionState.latestNodeId,
        status: persistedExecutionState.status,
        "completed-nodes": persistedExecutionState.completedNodes,
        "active-instances": persistedExecutionState.activeInstances,
        error: persistedExecutionState.error,
      };
      // Resume with snapshot node map (immutable)
      manager.resume(executionState, nodeMap).catch((error) => {
        console.error("Failed to resume execution:", error);
      });
      
      // Mark as initialized
      executionInitializedRef.current = initializationKey;
    } else {
      // Create execution state first, then start
      createExecutionState({
        sessionId: sessionId as any,
        nodeMapSnapshot: {
          nodeMapId: nodeMap["node-map-id"],
          firstNode: nodeMap["first-node"],
          nodes: nodeMap.nodes,
          metadata: nodeMap.metadata,
        },
      }).then(() => {
        // Start new execution
        manager.start(nodeMap).catch((error) => {
          console.error("Failed to start execution:", error);
        });
        
        // Mark as initialized
        executionInitializedRef.current = initializationKey;
      }).catch((error) => {
        console.error("Failed to create execution state:", error);
      });
    }

    return () => {
      // Only clear ref if session/nodeMap actually changed
      if (
        !executionInitializedRef.current ||
        executionInitializedRef.current.sessionId !== sessionId ||
        executionInitializedRef.current.nodeMapId !== nodeMap["node-map-id"]
      ) {
        managerRef.current = null;
        executionInitializedRef.current = null;
        setManagerReady(false);
      }
    };
  }, [sessionId, nodeMap?.["node-map-id"], persistedExecutionState?.nodeMapSnapshot?.nodeMapId, createExecutionState, allComponents, actionHistory, appendBlockHistory, appendActionHistory, aiAction, upsertPage, appendData, updateExecutionState, scheduleAutosave]);

  // Poll queue and processor state for observability
  useEffect(() => {
    if (!managerRef.current || sessionId === "new" || !managerReady) return;

    const updateState = () => {
      if (managerRef.current) {
        setActiveBlockProcessorState(managerRef.current.getActiveBlockProcessorState());
        setAiQueueState(managerRef.current.getAIQueueState());
        setPageQueueState(managerRef.current.getPageQueueState());
      }
    };

    // Initial update
    updateState();

    // Poll every 200ms for queue updates
    const interval = setInterval(updateState, 200);
    return () => clearInterval(interval);
  }, [sessionId, managerReady]);

  const handleContinue = useCallback(async (nodeInstanceId: NodeInstanceId, data?: any) => {
    if (managerRef.current) {
      await managerRef.current.continue(nodeInstanceId, data);
    }
  }, []);

  // Cleanup autosave on unmount - save immediately if there are pending changes
  useEffect(() => {
    // Store forceSave in a ref so it's available in cleanup
    const forceSaveRef = forceSave;
    
    return () => {
      // Clear any pending scheduled save
      if (autosaveTimeoutRef.current) {
        clearTimeout(autosaveTimeoutRef.current);
      }
      
      // Force immediate save if there are pending changes (for client-side navigation)
      if (PENDING_CHANGES_REF.current.size > 0) {
        forceSaveRef().catch((error) => {
          console.error("Failed to save on unmount:", error);
        });
      }
    };
  }, [forceSave]);

  // Handle browser navigation (closing tab, refreshing, etc.) - save before leaving
  useEffect(() => {
    // Use visibilitychange for better async support (fires when page becomes hidden)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden" && PENDING_CHANGES_REF.current.size > 0) {
        // Force immediate save when page becomes hidden
        forceSave().catch((error) => {
          console.error("Failed to save on visibility change:", error);
        });
      }
    };

    // Fallback to beforeunload for older browsers or additional coverage
    const handleBeforeUnload = () => {
      if (PENDING_CHANGES_REF.current.size > 0) {
        // Force immediate save (can't reliably await in beforeunload, but we try)
        forceSave().catch((error) => {
          console.error("Failed to save before unload:", error);
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);
    
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [forceSave]);

  return {
    activeBlock,
    executionState: executionState || persistedExecutionState,
    nodeMap,
    continue: handleContinue,
    setNodeMapFromTemplate,
    activeBlockProcessorState,
    aiQueueState,
    pageQueueState,
  };
}

