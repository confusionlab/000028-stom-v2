"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useCreateSession } from "@/lib/stores/sessionStore";
import { SessionCard } from "@/components/SessionCard";

interface Template {
  id: string;
  name: string;
  description: string;
  imageUrl?: string;
  tags?: string[];
}

export default function NewAdventures() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);
  const createSession = useCreateSession();
  const [isCreating, setIsCreating] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [hoveredTemplateId, setHoveredTemplateId] = useState<string | null>(null);
  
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
    if (isLoaded && !isSignedIn) {
      router.push("/sign-in");
      return;
    }
  }, [isLoaded, isSignedIn, router]);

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
    if (!currentUser?._id || !createSession || isCreating) {
      if (!currentUser) {
        router.push("/");
      }
      return;
    }
    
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
    <main className="min-h-screen bg-[#DEDEDE] flex flex-col">
      <div className="flex-1 flex flex-col">
        <div className="px-24 pt-32 pb-16">
          <h1 className="text-black uppercase font-sans text-5xl tracking-wide mb-12">
            NEW ADVENTURES
          </h1>
        </div>
        
        {!isLoaded ? (
          <div className="px-24">
            <p className="text-white font-sans">Loading...</p>
          </div>
        ) : templatesLoading ? (
          <div className="px-24">
            <p className="text-white font-sans">Loading templates...</p>
          </div>
        ) : templates.length === 0 ? (
          <div className="px-24">
            <p className="text-white font-sans">No templates available</p>
          </div>
        ) : (
          <div className="w-full space-y-12">
            {tagGroups.map(([tag, tagTemplates]) => (
              <div key={tag} className="w-screen">
                <div className="px-24 mb-6">
                  <h2 className="text-black font-base text-4xl tracking-wide">
                    {tag}
                  </h2>
                </div>
                <div className="overflow-x-auto w-full scrollbar-hide">
                  <div className="flex gap-22 w-max pl-24">
                    {tagTemplates.map((template) => (
                      <div key={template.id} className="shrink-0 w-[200px]">
                        <SessionCard
                          imageUrl={template.imageUrl}
                          title={template.name}
                          onClick={() => handleCreateSession(template.id)}
                          disabled={isCreating}
                          isHovered={hoveredTemplateId === template.id ? true : hoveredTemplateId !== null ? false : undefined}
                          onMouseEnter={() => setHoveredTemplateId(template.id)}
                          onMouseLeave={() => setHoveredTemplateId(null)}
                        />
                      </div>
                    ))}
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

