"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@clerk/nextjs";

const INITIAL_LIMIT = 10;
const LOAD_MORE_INCREMENT = 10;

export function SessionsList() {
  const { getToken } = useAuth();
  const identity = useQuery(api.users.getCurrentUser);
  const deleteSession = useMutation(api.sessions.deleteSession);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [limit, setLimit] = useState(INITIAL_LIMIT);
  
  // Keep track of the last known good sessions to prevent flicker
  const lastSessionsRef = useRef<any[]>([]);

  // Query limit + 1 to check if there are more sessions
  const sessionsWithExtra = useQuery(
    api.sessions.getSessionsByUser,
    identity?._id ? { userId: identity._id, status: undefined, limit: limit + 1 } : "skip"
  );
  
  // Update the ref when we have new data
  useEffect(() => {
    if (sessionsWithExtra) {
      lastSessionsRef.current = sessionsWithExtra.slice(0, limit);
    }
  }, [sessionsWithExtra, limit]);
  
  // Use the current sessions if available, otherwise fall back to the last known sessions
  const sessions = useMemo(() => {
    if (sessionsWithExtra) {
      return sessionsWithExtra.slice(0, limit);
    }
    return lastSessionsRef.current;
  }, [sessionsWithExtra, limit]);
  
  // Check if there are more sessions available
  const hasMore = sessionsWithExtra ? sessionsWithExtra.length > limit : false;

  const handleDelete = async (e: React.MouseEvent, sessionId: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!identity?._id) return;
    
    if (!confirm("Are you sure you want to delete this session?")) {
      return;
    }

    setDeletingId(sessionId);
    try {
      await deleteSession({
        sessionId,
        userId: identity._id,
      });
    } catch (error) {
      console.error("Failed to delete session:", error);
      alert("Failed to delete session. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  if (!identity) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">Loading user...</p>
      </div>
    );
  }

  if (!sessions || sessions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">No sessions yet.</p>
        <Link
          href="/sessions/new"
          className="inline-block rounded-lg bg-blue-500 px-4 py-2 text-white transition-colors hover:bg-blue-600"
        >
          Create Your First Session
        </Link>
      </div>
    );
  }

  const handleLoadMore = () => {
    setLimit(prev => prev + LOAD_MORE_INCREMENT);
  };

  return (
    <div className="space-y-4">
      {sessions.map((session) => (
        <div
          key={session._id}
          className="block p-6 bg-white dark:bg-gray-900 rounded-lg shadow hover:shadow-md transition-shadow border border-gray-200 dark:border-gray-800"
        >
          <div className="flex justify-between items-start">
            <Link href={`/sessions/${session._id}`} className="flex-1">
              <div>
                <h3 className="text-xl text-gray-900 dark:text-gray-100">
                  {session.metadata?.title || session.nodeMapId}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {session.metadata?.templateName || "Unknown template"}
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-3">
              <span
                className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                  session.status === "running"
                    ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                    : session.status === "completed"
                    ? "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
                    : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                }`}
              >
                {session.status}
              </span>
              <button
                onClick={(e) => handleDelete(e, session._id)}
                disabled={deletingId === session._id}
                className="p-1 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
          <Link href={`/sessions/${session._id}`}>
            <div className="mt-4 text-sm text-gray-600 dark:text-gray-400">
              Started: {new Date(session.startedAt).toLocaleDateString()}
            </div>
          </Link>
        </div>
      ))}
      
      {hasMore && (
        <div className="flex justify-center pt-4">
          <button
            onClick={handleLoadMore}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
          >
            Load More
          </button>
        </div>
      )}
    </div>
  );
}

