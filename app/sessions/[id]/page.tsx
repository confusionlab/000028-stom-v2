"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useSession, useCreateSession } from "@/lib/stores/sessionStore";
import { useBlockHistory } from "@/lib/stores/blockHistoryStore";
import { useSessionExecution } from "@/lib/engine/useSessionExecution";
import { Renderer } from "@/lib/renderer/renderer";
import { ObservabilityTool } from "@/components/dev/ObservabilityTool";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { NodeMap } from "@/lib/types";
import simpleFlow from "@/templates/simple-flow.json";
import journalFlow from "@/templates/journal-flow.json";
import branchExample from "@/templates/branch-example.json";

// Template mapping - static imports so webpack can bundle them
const templateMap: Record<string, NodeMap> = {
  "simple-flow-1": simpleFlow as NodeMap,
  "journal-flow-1": journalFlow as NodeMap,
  "branch-example-1": branchExample as NodeMap,
};

export default function SessionPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.id as string;
  const { isLoaded } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);
  const createSession = useCreateSession();

  // Handle "new" session creation
  useEffect(() => {
    if (sessionId === "new" && currentUser?._id && createSession) {
      createSession({
        userId: currentUser._id,
        nodeMapId: "simple-flow-1",
        metadata: {
          title: "New Session",
          templateName: "Simple Flow",
          nodeCount: 3,
        },
      }).then((newSessionId) => {
        router.replace(`/sessions/${newSessionId}`);
      }).catch((error) => {
        console.error("Failed to create session:", error);
      });
    }
  }, [sessionId, currentUser?._id, createSession, router]);

  // Skip queries for "new" session - they will return null anyway since "new" is not a valid ID
  const session = useSession(sessionId);
  const blockHistory = useBlockHistory(sessionId);

  // Initialize session execution
  // For new sessions, nodeMap will be created from template
  // For existing sessions, nodeMap comes from execution state snapshot
  const { 
    activeBlock, 
    continue: handleContinue, 
    setNodeMapFromTemplate, 
    nodeMap,
    activeBlockProcessorState,
    aiQueueState,
    pageQueueState,
  } = useSessionExecution(sessionId);
  
  // Observability tool state (dev only)
  const [showObservability, setShowObservability] = useState(false);
  
  // Keyboard shortcut for observability tool (press '1')
  useEffect(() => {
    // Only enable in development
    if (process.env.NODE_ENV !== "development") return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      // Press '1' key to toggle observability tool
      if (e.key === "1" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        // Only if not typing in an input/textarea
        const target = e.target as HTMLElement;
        if (target.tagName !== "INPUT" && target.tagName !== "TEXTAREA" && !target.isContentEditable) {
          e.preventDefault();
          setShowObservability((prev) => !prev);
        }
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
  
  // Load template for new sessions only (before execution state exists)
  useEffect(() => {
    if (!session?.nodeMapId) return;
    
    // Load template for new sessions (when execution state doesn't exist yet)
    const template = templateMap[session.nodeMapId];
    if (template) {
      setNodeMapFromTemplate(template);
    } else {
      console.error(`Template not found for nodeMapId: ${session.nodeMapId}`);
    }
  }, [session?.nodeMapId, setNodeMapFromTemplate]);
  

  if (!isLoaded || (sessionId === "new" && !currentUser)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Loading...</p>
      </div>
    );
  }

  // Show loading while creating new session
  if (sessionId === "new") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Creating new session...</p>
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

        <Renderer
          sessionId={sessionId}
          blockHistory={blockHistory}
          activeBlock={activeBlock}
          onContinue={handleContinue}
        />
        
        {/* Observability Tool (dev only) */}
        {process.env.NODE_ENV === "development" && (
          <ObservabilityTool
            sessionId={sessionId}
            nodeMap={nodeMap}
            activeBlockProcessorState={activeBlockProcessorState}
            aiQueueState={aiQueueState}
            pageQueueState={pageQueueState}
            isOpen={showObservability}
            onClose={() => setShowObservability(false)}
          />
        )}
      </div>
    </div>
  );
}

