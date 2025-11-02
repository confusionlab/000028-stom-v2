import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { SessionId, DataId, NodeInstanceId } from "../types";

export function useData(sessionId: SessionId, dataId: DataId) {
  return useQuery(api.dataKV.getData, sessionId === "new" ? "skip" : { sessionId, dataId });
}

export function useAllData(sessionId: SessionId) {
  return useQuery(api.dataKV.getAllData, sessionId === "new" ? "skip" : { sessionId });
}

export function useAppendData() {
  return useMutation(api.dataKV.appendData);
}

