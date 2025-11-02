import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { SessionId, NodeInstanceId } from "../types";

export function useBlockHistory(sessionId: SessionId) {
  return useQuery(api.blockHistory.getBlockHistory, sessionId === "new" ? "skip" : { sessionId });
}

export function useAppendBlockHistory() {
  return useMutation(api.blockHistory.appendBlockHistory);
}

