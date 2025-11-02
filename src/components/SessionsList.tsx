"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@clerk/nextjs";

export function SessionsList() {
  const { getToken } = useAuth();
  const identity = useQuery(api.users.getCurrentUser);

  const sessions = useQuery(
    api.sessions.getSessionsByUser,
    identity?._id ? { userId: identity._id, status: undefined } : "skip"
  );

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

  return (
    <div className="space-y-4">
      {sessions.map((session) => (
        <Link
          key={session._id}
          href={`/sessions/${session._id}`}
          className="block p-6 bg-white dark:bg-gray-900 rounded-lg shadow hover:shadow-md transition-shadow border border-gray-200 dark:border-gray-800"
        >
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                {session.metadata?.title || session.nodeMapId}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {session.metadata?.templateName || "Unknown template"}
              </p>
            </div>
            <div className="text-right">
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
            </div>
          </div>
          <div className="mt-4 text-sm text-gray-600 dark:text-gray-400">
            Started: {new Date(session.startedAt).toLocaleDateString()}
          </div>
        </Link>
      ))}
    </div>
  );
}

