"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useSession } from "@/lib/stores/sessionStore";
import { useBlockHistory } from "@/lib/stores/blockHistoryStore";
import { useData } from "@/lib/stores/dataKVStore";
import { ComponentMapper } from "@/components/ComponentMapper";
import type { NodeMap } from "@/lib/types";

export default function SessionPage() {
  const params = useParams();
  const sessionId = params.id as string;
  const { isLoaded } = useAuth();

  const session = useSession(sessionId);
  const blockHistory = useBlockHistory(sessionId);
  const allData = useData(sessionId);

  const [nodeMap, setNodeMap] = useState<NodeMap | null>(null);

  useEffect(() => {
    // Load template based on session data
    if (session?.nodeMapId) {
      // In production, this would load from the database or file system
      // For now, just set a simple example
      import("@/templates/simple-flow.json")
        .then((mod) => setNodeMap(mod.default))
        .catch(console.error);
    }
  }, [session?.nodeMapId]);

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Loading...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">Session not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            {session.metadata?.title || "Session"}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            {session.status}
          </p>
        </div>

        <div className="space-y-6">
          {blockHistory?.history.map((entry, index) => (
            <ComponentMapper
              key={entry.nodeInstanceId}
              componentKey={entry.component}
              props={entry.props}
              variant="snapshot"
              nodeInstanceId={entry.nodeInstanceId}
              indexInTimeline={index}
            />
          ))}

          {session.status === "running" && (
            <div className="p-4 bg-blue-50 dark:bg-blue-900 rounded-lg">
              <p className="text-blue-800 dark:text-blue-200">
                Session is running. Active block would appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

