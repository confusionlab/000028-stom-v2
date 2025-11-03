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
  // Track which blocks just transitioned from active to snapshot
  const newlyTransitionedBlocksRef = useRef<Set<NodeInstanceId>>(new Set());
  const previousActiveBlockIdRef = useRef<NodeInstanceId | null>(null);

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

  // Track opacity for each block (used for smooth transitions)
  const [blockOpacities, setBlockOpacities] = useState<Map<NodeInstanceId, number>>(new Map());
  
  // Calculate scroll-based opacity multiplier for history blocks
  const [scrollBasedOpacityMultiplier, setScrollBasedOpacityMultiplier] = useState(0.4);
  
  useEffect(() => {
    const currentActiveBlockId = activeBlock?.["node-instance-id"] || null;
    const previousActiveBlockId = previousActiveBlockIdRef.current;

    // If previous active block is now in history (snapshot), mark it as newly transitioned
    if (previousActiveBlockId && currentActiveBlockId !== previousActiveBlockId) {
      const isNowSnapshot = timeline.some(
        (entry) => entry.nodeInstanceId === previousActiveBlockId && entry.variant === "snapshot"
      );
      if (isNowSnapshot) {
        newlyTransitionedBlocksRef.current.add(previousActiveBlockId);
        // Start at 100% opacity, will transition to target opacity
        setBlockOpacities((prev) => {
          const newMap = new Map(prev);
          newMap.set(previousActiveBlockId, 1.0);
          return newMap;
        });
        // Clear the flag after transition completes
        setTimeout(() => {
          newlyTransitionedBlocksRef.current.delete(previousActiveBlockId);
        }, 300); // Match transition duration
      }
    }

    previousActiveBlockIdRef.current = currentActiveBlockId;
  }, [activeBlock, timeline]);

  // Update opacity for newly transitioned blocks to 40% (after a brief delay)
  // Per requirement: blocks should transition from 100% to 40% when becoming snapshots
  useEffect(() => {
    if (newlyTransitionedBlocksRef.current.size > 0) {
      // Always transition to 40% when first becoming a snapshot
      const targetOpacity = 0.4;
      // Use setTimeout to ensure the block is rendered at 100% first, then transition
      const timeoutId = setTimeout(() => {
        setBlockOpacities((prev) => {
          const newMap = new Map(prev);
          newlyTransitionedBlocksRef.current.forEach((nodeInstanceId) => {
            newMap.set(nodeInstanceId, targetOpacity);
          });
          return newMap;
        });
      }, 50); // Small delay to ensure 100% is rendered first
      
      return () => clearTimeout(timeoutId);
    }
  }, [activeBlock, timeline]); // Run when activeBlock or timeline changes (when transitions occur)

  // Update all blocks' opacity when scroll-based multiplier changes (except newly transitioned ones)
  useEffect(() => {
    const targetOpacity = scrollBasedOpacityMultiplier === 1.0 ? 1.0 : 0.4;
    setBlockOpacities((prev) => {
      const newMap = new Map(prev);
      // Update all blocks except newly transitioned ones (they will be updated by the effect above)
      timeline
        .filter((entry) => entry.variant === "snapshot")
        .forEach((entry) => {
          if (!newlyTransitionedBlocksRef.current.has(entry.nodeInstanceId)) {
            newMap.set(entry.nodeInstanceId, targetOpacity);
          }
        });
      return newMap;
    });
  }, [scrollBasedOpacityMultiplier, timeline]);
  useEffect(() => {
    const updateOpacity = () => {
      const container = document.getElementById("renderer-container");
      if (!container || !activeBlockRef.current) {
        setScrollBasedOpacityMultiplier(1.0);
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
        setScrollBasedOpacityMultiplier(1.0);
      } else {
        setScrollBasedOpacityMultiplier(0.4);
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
        {/* History blocks with per-block opacity control */}
        {timeline
          .filter((entry) => entry.variant === "snapshot")
          .map((entry) => {
            // Calculate opacity for this specific block
            // If block has a stored opacity (newly transitioned), use that
            // Otherwise, use scroll-based multiplier (0.4 or 1.0)
            const storedOpacity = blockOpacities.get(entry.nodeInstanceId);
            const blockOpacity = storedOpacity !== undefined 
              ? storedOpacity 
              : (scrollBasedOpacityMultiplier === 1.0 ? 1.0 : 0.4);
            // Always apply transition for smooth opacity changes
            const shouldTransition = true;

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
                opacity={blockOpacity}
                opacityTransition={shouldTransition}
              />
            );
          })}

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

