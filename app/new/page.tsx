"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useCreateSession } from "@/lib/stores/sessionStore";

interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export default function NewAdventures() {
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
    <main className="min-h-screen bg-[#C1C1C1] flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-16">
        <h1 className="text-white uppercase font-sans text-4xl tracking-wide mb-12">
          NEW ADVENTURES
        </h1>
        
        {!isLoaded || !currentUser ? (
          <p className="text-white font-sans">Loading...</p>
        ) : templatesLoading ? (
          <p className="text-white font-sans">Loading templates...</p>
        ) : templates.length === 0 ? (
          <p className="text-white font-sans">No templates available</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl w-full">
            {templates.map((template) => (
              <button
                key={template.id}
                onClick={() => handleCreateSession(template.id)}
                disabled={isCreating}
                className="p-6 bg-white/10 hover:bg-white/20 rounded-lg transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed border border-white/20"
              >
                <div className="text-4xl mb-3">{template.icon}</div>
                <h3 className="text-white font-sans text-xl font-semibold mb-2">
                  {template.name}
                </h3>
                <p className="text-white/80 font-sans text-sm">
                  {template.description}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

