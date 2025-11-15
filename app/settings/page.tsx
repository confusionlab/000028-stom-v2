"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";

export default function SettingsPage() {
  const router = useRouter();
  const { isLoaded } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);
  const deleteAllSessions = useMutation(api.sessions.deleteAllSessionsByUser);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleDeleteAll = async () => {
    if (!currentUser?._id || !deleteAllSessions || isDeleting) return;

    setIsDeleting(true);
    try {
      await deleteAllSessions({ userId: currentUser._id });
      setShowConfirm(false);
      // Redirect to home page after deletion
      router.push("/");
    } catch (error) {
      console.error("Failed to delete all sessions:", error);
      alert("Failed to delete all sessions. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 font-sans dark:bg-black">
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-semibold text-black dark:text-zinc-50">
            Settings
          </h1>
          <div className="flex gap-4 items-center">
            <Link
              href="/"
              className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Back to Home
            </Link>
            <UserButton />
          </div>
        </div>

        <Authenticated>
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow border border-gray-200 dark:border-gray-800 p-6">
            <h2 className="text-xl font-semibold text-black dark:text-zinc-50 mb-4">
              Data Management
            </h2>
            
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-medium text-black dark:text-zinc-50 mb-1">
                    Delete All Entries
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Permanently delete all your sessions and related data. This action cannot be undone.
                  </p>
                </div>
                {!showConfirm ? (
                  <button
                    onClick={() => setShowConfirm(true)}
                    className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium"
                  >
                    Delete All
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={handleDeleteAll}
                      disabled={isDeleting}
                      className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isDeleting ? "Deleting..." : "Confirm Delete"}
                    </button>
                    <button
                      onClick={() => setShowConfirm(false)}
                      disabled={isDeleting}
                      className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              {showConfirm && (
                <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <p className="text-sm text-red-800 dark:text-red-200">
                    ⚠️ Are you sure you want to delete all your sessions? This action is permanent and cannot be undone.
                  </p>
                </div>
              )}
            </div>
          </div>
        </Authenticated>

        <Unauthenticated>
          <div className="flex flex-col items-center gap-4">
            <p className="text-lg text-zinc-600 dark:text-zinc-400">
              Please sign in to access settings.
            </p>
            <SignInButton />
          </div>
        </Unauthenticated>
      </div>
    </main>
  );
}

