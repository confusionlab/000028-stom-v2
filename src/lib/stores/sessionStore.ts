import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { SessionId } from "../types";

export function useSessions(userId: string, status?: "running" | "completed" | "paused" | "error") {
  return useQuery(api.sessions.getSessionsByUser, { userId, status });
}

export function useSession(sessionId: SessionId) {
  return useQuery(api.sessions.getSession, sessionId === "new" ? "skip" : { sessionId });
}

export function useCreateSession() {
  return useMutation(api.sessions.createSession);
}

export function useUpdateSessionStatus() {
  return useMutation(api.sessions.updateSessionStatus);
}

export function useUpdateLatestNodeId() {
  return useMutation(api.sessions.updateLatestNodeId);
}

