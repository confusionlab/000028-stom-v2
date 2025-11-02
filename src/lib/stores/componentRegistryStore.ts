import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

export function useComponent(componentKey: string) {
  return useQuery(api.componentRegistry.getComponent, { componentKey });
}

export function useAllComponents() {
  return useQuery(api.componentRegistry.getAllComponents);
}

