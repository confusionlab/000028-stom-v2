"use client";

import React, { useState, useEffect } from "react";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton, UserButton } from "@clerk/nextjs";
import { SessionsList } from "@/components/SessionsList";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { useCreateSession } from "@/lib/stores/sessionStore";
import Link from "next/link";

interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export default function Home() {
  const router = useRouter();
  const { isLoaded } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);
  const createSession = useCreateSession();
  const [isCreating, setIsCreating] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const response = await fetch("/api/templates");
        if (response.ok) {
          const data = await response.json();
          setTemplates(data);
        } else {
          console.error("Failed to fetch templates");
        }
      } catch (error) {
        console.error("Error fetching templates:", error);
      } finally {
        setTemplatesLoading(false);
      }
    };

    fetchTemplates();
  }, []);

  const handleCreateSession = async (templateId: string) => {
    if (!currentUser?._id || !createSession || isCreating) return;
    
    setIsCreating(true);
    try {
      const template = templates.find((t) => t.id === templateId);
      const newSessionId = await createSession({
        userId: currentUser._id,
        nodeMapId: templateId,
        metadata: {
          title: template?.name || "New Session",
          templateName: template?.name || "Unknown",
          nodeCount: 3,
        },
      });
      
      router.push(`/sessions/${newSessionId}`);
    } catch (error) {
      console.error("Failed to create session:", error);
      setIsCreating(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 font-sans dark:bg-black">
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="flex flex-col items-center gap-6 text-center mb-12">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            Welcome to Stom v2
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400">
            Node-based execution system
          </p>
        </div>
        
        <Authenticated>
          <div className="max-w-4xl mx-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-black dark:text-zinc-50">
                Your Sessions
              </h2>
              <div className="flex gap-4 items-center">
                {process.env.NODE_ENV === "development" && (
                  <Link
                    href="/editor"
                    className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    Editor
                  </Link>
                )}
                <Link
                  href="/settings"
                  className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  Settings
                </Link>
                <UserButton />
              </div>
            </div>
            
            {/* Templates Section */}
            <div className="mb-12">
              <h3 className="text-xl font-semibold text-black dark:text-zinc-50 mb-4">
                Start a New Session
              </h3>
              {templatesLoading ? (
                <div className="text-center py-8 text-gray-600 dark:text-gray-400">
                  Loading templates...
                </div>
              ) : templates.length === 0 ? (
                <div className="text-center py-8 text-gray-600 dark:text-gray-400">
                  No templates available
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {templates.map((template) => (
                    <button
                      key={template.id}
                      onClick={() => handleCreateSession(template.id)}
                      disabled={isCreating}
                      className="p-6 bg-white dark:bg-gray-900 rounded-lg shadow hover:shadow-md transition-all border border-gray-200 dark:border-gray-800 text-left disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <div className="text-4xl mb-2">{template.icon}</div>
                      <h4 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
                        {template.name}
                      </h4>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {template.description}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Existing Sessions */}
            <div className="mb-6">
              <h3 className="text-xl font-semibold text-black dark:text-zinc-50 mb-4">
                Existing Sessions
              </h3>
              <SessionsList />
            </div>
          </div>
        </Authenticated>

        <Unauthenticated>
          <div className="flex flex-col items-center gap-4">
            <p className="text-lg text-zinc-600 dark:text-zinc-400">
              Please sign in to continue.
            </p>
            <SignInButton />
          </div>
        </Unauthenticated>
      </div>
    </main>
  );
}
