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
  imageUrl?: string;
  tags?: string[];
}

export default function NewAdventures() {
  const router = useRouter();
  const { isLoaded } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);
  const createSession = useCreateSession();
  const [isCreating, setIsCreating] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  
  // Group templates by tags
  const groupedTemplates = templates.reduce((acc, template) => {
    const tagKey = template.tags && template.tags.length > 0 
      ? template.tags[0] 
      : "Other";
    if (!acc[tagKey]) {
      acc[tagKey] = [];
    }
    acc[tagKey].push(template);
    return acc;
  }, {} as Record<string, Template[]>);
  
  // Sort tag groups alphabetically, with "Other" at the end
  const tagGroups = Object.entries(groupedTemplates).sort(([tagA], [tagB]) => {
    if (tagA === "Other") return 1;
    if (tagB === "Other") return -1;
    return tagA.localeCompare(tagB);
  });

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
          <div className="w-full max-w-6xl space-y-12">
            {tagGroups.map(([tag, tagTemplates]) => (
              <div key={tag}>
                <h2 className="text-white uppercase font-sans text-2xl tracking-wide mb-6">
                  {tag}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {tagTemplates.map((template) => (
                    <button
                      key={template.id}
                      onClick={() => handleCreateSession(template.id)}
                      disabled={isCreating}
                      className="p-6 bg-white/10 hover:bg-white/20 rounded-lg transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed border border-white/20"
                    >
                      {template.imageUrl && (
                        <div className="mb-4 aspect-video rounded overflow-hidden bg-white/10">
                          <img
                            src={template.imageUrl}
                            alt={template.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <h3 className="text-white font-sans text-xl font-semibold mb-2">
                        {template.name}
                      </h3>
                      <p className="text-white/80 font-sans text-sm">
                        {template.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

