import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { SessionId, PageId } from "../types";

export function usePage(sessionId: SessionId, pageId: PageId) {
  return useQuery(
    api.pages.getPage,
    sessionId === "new" ? "skip" : { sessionId, pageId }
  );
}

export function useAllPages(sessionId: SessionId) {
  return useQuery(
    api.pages.getAllPages,
    sessionId === "new" ? "skip" : { sessionId }
  );
}

export function useUpsertPage() {
  return useMutation(api.pages.upsertPage);
}

export function useDeletePage() {
  return useMutation(api.pages.deletePage);
}

