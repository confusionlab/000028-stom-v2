"use client";

import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@clerk/nextjs";
import { useSessions } from "@/lib/stores/sessionStore";
import { useState } from "react";

export default function PastDiscoveries() {
  const { isLoaded } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);
  const deleteSession = useMutation(api.sessions.deleteSession);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  
  const sessions = useSessions(
    currentUser?._id,
    undefined
  );

  const handleDelete = async (e: React.MouseEvent, sessionId: string) => {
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
    <main className="min-h-screen bg-[#C1C1C1] flex flex-col">
      <div className="flex-1 flex flex-col items-center px-8 py-16">
        <h1 className="text-white uppercase font-sans text-4xl tracking-wide mb-12">
          PAST DISCOVERIES
        </h1>
        
        {!isLoaded || !currentUser ? (
          <p className="text-white font-sans">Loading...</p>
        ) : !sessions || sessions.length === 0 ? (
          <p className="text-white font-sans">No sessions yet.</p>
        ) : (
          <div className="w-full max-w-4xl space-y-4">
            {sessions.map((session) => (
              <div
                key={session._id}
                className="p-6 bg-white/10 hover:bg-white/20 rounded-lg transition-all border border-white/20"
              >
                <div className="flex justify-between items-start">
                  <Link href={`/sessions/${session._id}`} className="flex-1">
                    <div>
                      <h3 className="text-white font-sans text-xl font-semibold mb-1">
                        {session.metadata?.title || session.nodeMapId}
                      </h3>
                      <p className="text-white/80 font-sans text-sm mb-2">
                        {session.metadata?.templateName || "Unknown template"}
                      </p>
                      <p className="text-white/60 font-sans text-xs">
                        Started: {new Date(session.startedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </Link>
                  <div className="flex items-center gap-3 ml-4">
                    <span
                      className={`inline-block px-3 py-1 rounded text-xs font-medium ${
                        session.status === "running"
                          ? "bg-green-500/30 text-white"
                          : session.status === "completed"
                          ? "bg-white/20 text-white"
                          : "bg-yellow-500/30 text-white"
                      }`}
                    >
                      {session.status}
                    </span>
                    <button
                      onClick={(e) => handleDelete(e, session._id)}
                      disabled={deletingId === session._id}
                      className="p-1 text-white/80 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="Delete session"
                    >
                      {deletingId === session._id ? (
                        <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      ) : (
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                    </button>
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

