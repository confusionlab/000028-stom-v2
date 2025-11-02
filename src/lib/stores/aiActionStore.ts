import { useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";

export function useAIAction() {
  return useAction(api.ai.processAI);
}

