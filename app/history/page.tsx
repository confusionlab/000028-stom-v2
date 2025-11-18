"use client";

import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@clerk/nextjs";
import { useSessions } from "@/lib/stores/sessionStore";
import { SessionCard } from "@/components/SessionCard";
import { useState, useEffect } from "react";

export default function PastDiscoveries() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);
  const deleteSession = useMutation(api.sessions.deleteSession);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [hoveredSessionId, setHoveredSessionId] = useState<string | null>(null);
  
  const sessions = useSessions(
    currentUser?._id,
    undefined
  );

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push("/sign-in");
    }
  }, [isLoaded, isSignedIn, router]);

  // Get execution states for all sessions to access imageUrl
  const sessionIds = sessions?.map(s => s._id) || [];
  const executionStatesMap = useQuery(
    api.executionStates.getExecutionStatesBySessionIds,
    sessionIds.length > 0 ? { sessionIds } : "skip"
  );

  // Group sessions by status
  const groupedSessions = (sessions || []).reduce((acc, session) => {
    const statusKey = session.status || "Other";
    if (!acc[statusKey]) {
      acc[statusKey] = [];
    }
    acc[statusKey].push(session);
    return acc;
  }, {} as Record<string, any[]>);

  // Sort status groups
  const statusGroups = Object.entries(groupedSessions).sort(([statusA], [statusB]) => {
    const order = { running: 0, completed: 1, paused: 2, error: 3, Other: 4 };
    return (order[statusA as keyof typeof order] ?? 999) - (order[statusB as keyof typeof order] ?? 999);
  });

  const handleSessionClick = (sessionId: any) => {
    router.push(`/sessions/${sessionId}`);
  };

  const handleDelete = async (e: React.MouseEvent, sessionId: any) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!currentUser?._id) return;
    
    if (!confirm("Are you sure you want to delete this session?")) {
      return;
    }

    setDeletingId(sessionId);
    try {
      await deleteSession({
        sessionId,
        userId: currentUser._id,
      });
    } catch (error) {
      console.error("Failed to delete session:", error);
      alert("Failed to delete session. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#DEDEDE] flex flex-col">
      <div className="flex-1 flex flex-col">
        <div className="px-24 pt-32 pb-16">
          <h1 className="text-black uppercase font-sans text-5xl tracking-wide mb-12">
            PAST DISCOVERIES
          </h1>
        </div>
        
        {!isLoaded ? (
          <div className="px-24">
            <p className="text-white font-sans">Loading...</p>
          </div>
        ) : !currentUser ? (
          <div className="px-24">
            <p className="text-white font-sans">Please sign in to view your sessions.</p>
          </div>
        ) : !sessions || sessions.length === 0 ? (
          <div className="px-24">
            <p className="text-white font-sans">No sessions yet.</p>
          </div>
        ) : (
          <div className="w-full space-y-12">
            {statusGroups.map(([status, statusSessions]) => (
              <div key={status} className="w-screen">
                <div className="px-24 mb-6">
                  <h2 className="text-black font-base text-4xl tracking-wide">
                    {status}
                  </h2>
                </div>
                <div className="overflow-x-auto w-full scrollbar-hide">
                  <div className="flex gap-18 w-max pl-24">
                    {statusSessions.map((session) => {
                      const executionState = executionStatesMap?.[session._id];
                      const imageUrl = executionState?.nodeMapSnapshot?.metadata?.imageUrl;
                      return (
                        <div key={session._id} className="shrink-0 w-[200px]">
                          <SessionCard
                            imageUrl={imageUrl}
                            title={session.metadata?.title || session.nodeMapId}
                            onClick={() => handleSessionClick(session._id)}
                            disabled={false}
                            isHovered={hoveredSessionId === session._id ? true : hoveredSessionId !== null ? false : undefined}
                            onMouseEnter={() => setHoveredSessionId(session._id)}
                            onMouseLeave={() => setHoveredSessionId(null)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

