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
import type { NodeMap, ExecutionState, ActiveBlock, NodeInstanceId, SessionId } from "../types";

export function useSessionExecution(sessionId: SessionId, nodeMap: NodeMap | null) {
  const [activeBlock, setActiveBlock] = useState<ActiveBlock | null>(null);
  const [executionState, setExecutionState] = useState<ExecutionState | null>(null);
  const managerRef = useRef<SessionExecutionManager | null>(null);

  // Get hooks
  const appendBlockHistory = useAppendBlockHistory();
  const appendActionHistory = useAppendActionHistory();
  const aiAction = useAIAction();
  const upsertPage = useUpsertPage();
  const appendData = useAppendData();
  const updateExecutionState = useUpdateExecutionState(sessionId);
  const createExecutionState = useCreateExecutionState();
  const persistedExecutionState = useExecutionState(sessionId);
  const allData = useAllData(sessionId);

  // Build data map from allData for interpolation
  const dataMap = useMemo(() => {
    if (!allData) return new Map<string, any[]>();
    
    const map = new Map<string, any[]>();
    allData.forEach((dataKV) => {
      // Convert instances array to the format expected by interpolation
      const instances = dataKV.instances.map(inst => inst.data);
      map.set(dataKV.dataId, instances);
    });
    return map;
  }, [allData]);

  // Initialize SessionExecutionManager
  useEffect(() => {
    if (!sessionId || sessionId === "new") return;

    const hooks = {
      getDataMap: () => dataMap,
      appendBlockHistory: async (params: {
        nodeInstanceId: NodeInstanceId;
        type: "display" | "input";
        component: string;
        props: Record<string, any>;
      }) => {
        await appendBlockHistory({
          sessionId,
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
        await appendActionHistory({
          sessionId,
          ...params,
        });
      },
      aiAction: async (params: { request: any; outputSchema?: any }) => {
        return await aiAction(params);
      },
      upsertPage: async (params: { sessionId: SessionId; pageId: string; doc: any }) => {
        await upsertPage(params);
      },
      appendData: async (params: {
        sessionId: SessionId;
        dataId: string;
        schemaRef: string;
        nodeInstanceId: NodeInstanceId;
        data: any;
      }) => {
        await appendData(params);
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
          // Persist to Convex
          await updateExecutionState({
            latestNodeId: state["latest-node-id"],
            status: state.status,
            completedNodes: state["completed-nodes"],
            activeInstances: state["active-instances"],
            error: state.error,
          });
        },
        onError: (error) => {
          console.error("Session execution error:", error);
        },
      }
    );

    managerRef.current = manager;

    // Load or start execution
    if (nodeMap && persistedExecutionState) {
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
      // Resume existing execution
      manager.resume(executionState, nodeMap).catch(console.error);
    } else if (nodeMap) {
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
        manager.start(nodeMap).catch(console.error);
      }).catch(console.error);
    }

    return () => {
      managerRef.current = null;
    };
  }, [sessionId, nodeMap, persistedExecutionState, createExecutionState, dataMap]);

  const handleContinue = useCallback(async (nodeInstanceId: NodeInstanceId, data?: any) => {
    if (managerRef.current) {
      await managerRef.current.continue(nodeInstanceId, data);
    }
  }, []);

  return {
    activeBlock,
    executionState: executionState || persistedExecutionState,
    continue: handleContinue,
  };
}

