import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { SessionId, NodeInstanceId, Qid, ActionStatus } from "../types";
import type { AIAction, PageAction, BranchAction } from "../types";

export function useActionHistory(sessionId: SessionId) {
  return useQuery(
    api.actionHistory.getActionHistory,
    sessionId === "new" ? "skip" : { sessionId }
  );
}

export function useAppendActionHistory() {
  return useMutation(api.actionHistory.appendActionHistory);
}

