import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { ExecutionState, ExecutionStatus, NodeId, NodeInstanceId, NodeMap } from "../types";

export function useExecutionState(sessionId: string) {
  return useQuery(api.executionStates.getExecutionState, sessionId === "new" ? "skip" : { sessionId });
}

export function useCreateExecutionState() {
  return useMutation(api.executionStates.createExecutionState);
}

export function useUpdateExecutionState(sessionId: string) {
  const update = useMutation(api.executionStates.updateExecutionState);

  return async (params: {
    latestNodeId?: NodeId;
    status?: ExecutionStatus;
    completedNodes?: NodeInstanceId[];
    activeInstances?: NodeInstanceId[];
    error?: string;
  }) => {
    await update({ sessionId, ...params });
  };
}

