"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import { ComponentMapper } from "@/components/ComponentMapper";
import type { BlockHistoryEntry, ActiveBlock, NodeInstanceId } from "../types";
import { gsap } from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

gsap.registerPlugin(ScrollToPlugin);

export interface RendererProps {
  sessionId: string;
  blockHistory: { history: BlockHistoryEntry[] } | null | undefined;
  activeBlock: ActiveBlock | null;
  onContinue: (nodeInstanceId: NodeInstanceId, data?: any) => void;
}

/**
 * Renderer component that composes the timeline from BlockHistory and ActiveBlock.
 * Implements Spec 8.6 requirements:
 * - Full-viewport container
 * - Timeline composition (old → new, top → bottom)
 * - Pending/active/snapshot state management
 * - Opacity transitions
 * - Scrolling and focus management
 */
export const Renderer: React.FC<RendererProps> = ({
  sessionId,
  blockHistory,
  activeBlock,
  onContinue,
}) => {
  const activeBlockRef = useRef<HTMLDivElement>(null);
  const [shouldAnimate, setShouldAnimate] = useState(true);
  const [userScrolling, setUserScrolling] = useState(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastActiveBlockRef = useRef<{ nodeInstanceId: NodeInstanceId | null; status: string | null }>({
    nodeInstanceId: null,
    status: null,
  });

  // Combine block history and active block into timeline
  const timeline = useMemo(() => {
    const historyEntries = blockHistory?.history || [];
    const timelineEntries: Array<{
      nodeInstanceId: NodeInstanceId;
      variant: "snapshot" | "active" | "pending";
      componentKey: string;
      props: Record<string, any>;
      timestamp: string;
      index: number;
    }> = [];

    // Build a set of nodeInstanceIds that exist in history
    const historyNodeInstanceIds = new Set(
      historyEntries.map((entry) => entry.nodeInstanceId)
    );

    // Add all history entries as snapshots
    historyEntries.forEach((entry: any, index: number) => {
      timelineEntries.push({
        nodeInstanceId: entry["node-instance-id"] || entry.nodeInstanceId,
        variant: "snapshot",
        componentKey: entry.component,
        props: entry.props,
        timestamp: entry.timestamp,
        index,
      });
    });

    // Add active block if present AND not already in history
    // This prevents the blank flash - once a block is in history, we don't show it as active anymore
    if (activeBlock && !historyNodeInstanceIds.has(activeBlock["node-instance-id"])) {
      const activeIndex = timelineEntries.length;
      timelineEntries.push({
        nodeInstanceId: activeBlock["node-instance-id"],
        variant: activeBlock.status === "pending" ? "pending" : "active",
        componentKey: activeBlock.ui.component,
        props: activeBlock.ui.props,
        timestamp: new Date().toISOString(),
        index: activeIndex,
      });
    }

    return timelineEntries;
  }, [blockHistory, activeBlock]);

  // Handle scroll events to detect user scrolling
  useEffect(() => {
    const handleScroll = () => {
      setUserScrolling(true);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = setTimeout(() => {
        setUserScrolling(false);
      }, 150);
    };

    const container = document.getElementById("renderer-container");
    if (container) {
      container.addEventListener("scroll", handleScroll);
      return () => {
        container.removeEventListener("scroll", handleScroll);
        if (scrollTimeoutRef.current) {
          clearTimeout(scrollTimeoutRef.current);
        }
      };
    }
  }, []);

  // Auto-scroll to active block only when it's first mounted or transitions from pending to active
  useEffect(() => {
    // Reset ref if activeBlock becomes null
    if (!activeBlock) {
      lastActiveBlockRef.current = {
        nodeInstanceId: null,
        status: null,
      };
      return;
    }

    // Update ref for pending status but don't scroll
    if (activeBlock.status === "pending") {
      lastActiveBlockRef.current = {
        nodeInstanceId: activeBlock["node-instance-id"],
        status: activeBlock.status,
      };
      return;
    }

    // Only proceed if status is active and we have a ref
    if (activeBlock.status !== "active" || !activeBlockRef.current || userScrolling) {
      // Update ref even if we don't scroll
      lastActiveBlockRef.current = {
        nodeInstanceId: activeBlock["node-instance-id"],
        status: activeBlock.status,
      };
      return;
    }

    const currentBlockId = activeBlock["node-instance-id"];
    const lastBlockId = lastActiveBlockRef.current.nodeInstanceId;
    const lastStatus = lastActiveBlockRef.current.status;

    // Only scroll if:
    // 1. This is a new active block (different node-instance-id)
    // 2. OR the same block transitioned from pending to active
    const shouldScroll =
      currentBlockId !== lastBlockId ||
      (currentBlockId === lastBlockId && lastStatus === "pending" && activeBlock.status === "active");

    if (shouldScroll) {
      // Use requestAnimationFrame to ensure DOM is rendered
      requestAnimationFrame(() => {
        if (!activeBlockRef.current) return;
        
        const container = document.getElementById("renderer-container");
        if (container && activeBlockRef.current) {
          gsap.to(container, {
            scrollTo: {
              y: activeBlockRef.current,
              offsetY: 0
            },
            duration: 1,
            ease: "power2.inOut"
          });
        }
      });
    }

    // Update ref after checking
    lastActiveBlockRef.current = {
      nodeInstanceId: currentBlockId,
      status: activeBlock.status,
    };
  }, [activeBlock?.status, activeBlock?.["node-instance-id"], userScrolling]);

  // Calculate opacity for history blocks based on scroll position
  const [historyOpacity, setHistoryOpacity] = useState(0.4);
  useEffect(() => {
    const updateOpacity = () => {
      const container = document.getElementById("renderer-container");
      if (!container || !activeBlockRef.current) {
        setHistoryOpacity(1.0);
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const activeRect = activeBlockRef.current.getBoundingClientRect();
      
      // Viewport midpoint
      const viewportMidpoint = containerRect.top + containerRect.height / 2;
      // Active block top position
      const activeBlockTop = activeRect.top;

      // If active block is scrolled below the midpoint of the viewport, set to 100% opacity
      if (activeBlockTop > viewportMidpoint) {
        setHistoryOpacity(1.0);
      } else {
        setHistoryOpacity(0.4);
      }
    };

    const container = document.getElementById("renderer-container");
    if (container) {
      container.addEventListener("scroll", updateOpacity);
      // Also listen to resize events in case viewport changes
      window.addEventListener("resize", updateOpacity);
      updateOpacity();
      return () => {
        container.removeEventListener("scroll", updateOpacity);
        window.removeEventListener("resize", updateOpacity);
      };
    }
  }, [activeBlock]);

  // Handle continue for active blocks
  const handleContinue = (
    nodeInstanceId: NodeInstanceId,
    data?: any,
    componentProps?: any
  ) => {
    // For input components, data is passed via onSubmit
    onContinue(nodeInstanceId, data);
  };

  // Render pending placeholder
  const renderPendingPlaceholder = (index: number) => (
    <div
      key={`pending-${index}`}
      className="flex items-center justify-center"
    >
      <div className="flex gap-2">
        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0.1s" }} />
        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0.2s" }} />
      </div>
    </div>
  );

  // Check if there are any history blocks
  const hasHistoryBlocks = useMemo(() => {
    return (blockHistory?.history?.length || 0) > 0;
  }, [blockHistory]);

  return (
    <div
      id="renderer-container"
      className="w-full h-screen overflow-y-auto bg-background flex flex-col"
      style={{ 
        padding: 0,
        paddingBottom: hasHistoryBlocks ? '50vh' : 0
      }}
    >
        {/* History blocks with opacity control */}
        <div style={{ opacity: historyOpacity, transition: "opacity 0.3s" }}>
          {timeline
            .filter((entry) => entry.variant === "snapshot")
            .map((entry) => {
              // Props are already fully resolved when stored in BlockHistory by ActiveBlockProcessor
              return (
                <ComponentMapper
                  key={entry.nodeInstanceId}
                  componentKey={entry.componentKey}
                  props={entry.props}
                  variant="snapshot"
                  nodeInstanceId={entry.nodeInstanceId}
                  indexInTimeline={entry.index}
                  shouldAnimate={false}
                />
              );
            })}
        </div>

        {/* Active block */}
        {activeBlock && (
          <div ref={activeBlockRef}>
            {activeBlock.status === "pending" ? (
              renderPendingPlaceholder(timeline.length - 1)
            ) : (
              <ComponentMapper
                key={activeBlock["node-instance-id"]}
                componentKey={activeBlock.ui.component}
                props={{
                  ...activeBlock.ui.props,
                  onSubmit: (data?: any) =>
                    handleContinue(
                      activeBlock["node-instance-id"],
                      data,
                      activeBlock.ui.props
                    ),
                }}
                variant="active"
                nodeInstanceId={activeBlock["node-instance-id"]}
                indexInTimeline={timeline.length - 1}
                shouldAnimate={shouldAnimate}
                resumeFocus={true}
                onContinue={() =>
                  handleContinue(activeBlock["node-instance-id"])
                }
              />
            )}
          </div>
        )}
    </div>
  );
};

