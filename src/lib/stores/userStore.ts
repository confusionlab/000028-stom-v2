import { useMutation, useQuery } from "convex/react";
import { useConvexAuth } from "convex/react";
import { useEffect } from "react";
import { api } from "../../../convex/_generated/api";

export function useStoreUser() {
  return useMutation(api.users.storeUser);
}

export function useCurrentUser() {
  return useQuery(api.users.getCurrentUser);
}

// Hook to automatically store user on sign-in
export function useStoreUserEffect() {
  const { isAuthenticated } = useConvexAuth();
  const storeUser = useStoreUser();

  useEffect(() => {
    if (isAuthenticated) {
      // Store/update user in database on sign-in
      storeUser().catch(console.error);
    }
  }, [isAuthenticated, storeUser]);
}

