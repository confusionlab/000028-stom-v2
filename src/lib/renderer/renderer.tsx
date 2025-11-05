"use client";

import React, { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { ComponentMapper } from "@/components/ComponentMapper";
import { PendingDots } from "@/components/ui/PendingDots";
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
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastActiveBlockRef = useRef<{ nodeInstanceId: NodeInstanceId | null; status: string | null }>({
    nodeInstanceId: null,
    status: null,
  });
  // Track which blocks just transitioned from active to snapshot
  const newlyTransitionedBlocksRef = useRef<Set<NodeInstanceId>>(new Set());
  const previousActiveBlockIdRef = useRef<NodeInstanceId | null>(null);
  // Store refs to block elements for GSAP animations
  const blockElementRefs = useRef<Map<NodeInstanceId, HTMLDivElement>>(new Map());
  // Store GSAP animation instances for cleanup
  const gsapAnimationsRef = useRef<Map<NodeInstanceId, gsap.core.Tween>>(new Map());
  // Track which blocks have had initial opacity set to avoid resetting on re-renders
  const initializedBlocksRef = useRef<Set<NodeInstanceId>>(new Set());
  // Track the current container scroll tween so we can cancel/replace it
  const containerScrollTweenRef = useRef<gsap.core.Tween | null>(null);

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
      historyEntries.map((entry: any) => entry["node-instance-id"] || entry.nodeInstanceId)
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
      // Ignore scroll events triggered by our own programmatic auto-scroll
      if (isAutoScrolling) return;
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
  }, [isAutoScrolling]);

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
      // Immediately mark that we're auto-scrolling so dimming is disabled before any scroll occurs
      setIsAutoScrolling(true);
      // Use requestAnimationFrame to ensure DOM is rendered
      requestAnimationFrame(() => {
        if (!activeBlockRef.current) {
          setIsAutoScrolling(false);
          return;
        }
        
        const container = document.getElementById("renderer-container");
        const activeEl = activeBlockRef.current;
        if (container && activeEl) {
          const containerRect = container.getBoundingClientRect();
          const activeRect = activeEl.getBoundingClientRect();
          const elementTopWithinContainer = activeRect.top - containerRect.top + container.scrollTop;
          const centeredScrollTop =
            elementTopWithinContainer - (container.clientHeight / 2) + (activeEl.clientHeight / 2);
          const maxScrollTop = container.scrollHeight - container.clientHeight;
          const clampedScrollTop = Math.max(0, Math.min(centeredScrollTop, maxScrollTop));
          // Cancel any in-progress container scroll tween before starting a new one
          if (containerScrollTweenRef.current) {
            containerScrollTweenRef.current.kill();
            containerScrollTweenRef.current = null;
          }
          containerScrollTweenRef.current = gsap.to(container, {
            scrollTo: { y: clampedScrollTop },
            duration: 1,
            ease: "power2.inOut",
            onStart: () => setIsAutoScrolling(true),
            onComplete: () => {
              setIsAutoScrolling(false);
              containerScrollTweenRef.current = null;
            },
            onInterrupt: () => {
              setIsAutoScrolling(false);
              containerScrollTweenRef.current = null;
            },
          });
        } else {
          setIsAutoScrolling(false);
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
  const [scrollBasedOpacityMultiplier, setScrollBasedOpacityMultiplier] = useState(0.3);
  
  // Track transitions and animate with GSAP
  useLayoutEffect(() => {
    const currentActiveBlockId = activeBlock?.["node-instance-id"] || null;
    const previousActiveBlockId = previousActiveBlockIdRef.current;

    // If previous active block is now in history (snapshot), animate it
    if (previousActiveBlockId && currentActiveBlockId !== previousActiveBlockId) {
      const isNowSnapshot = timeline.some(
        (entry) => entry.nodeInstanceId === previousActiveBlockId && entry.variant === "snapshot"
      );
      if (isNowSnapshot) {
        newlyTransitionedBlocksRef.current.add(previousActiveBlockId);
        const blockElement = blockElementRefs.current.get(previousActiveBlockId);
        
        if (blockElement) {
          // Kill any existing animation for this block
          const existingAnimation = gsapAnimationsRef.current.get(previousActiveBlockId);
          if (existingAnimation) {
            existingAnimation.kill();
          }
          
          // Set initial opacity to 100%
          gsap.set(blockElement, { opacity: 1.0 });
          
          // Animate to 30% opacity over 0.8 seconds
          const animation = gsap.fromTo(
            blockElement,
            { opacity: 1.0 },
            {
              opacity: 0.3,
              duration: 0.8,
              ease: "power2.out",
              immediateRender: true,
              onComplete: () => {
              // Update state to match final opacity
              setBlockOpacities((prev) => {
                const newMap = new Map(prev);
                newMap.set(previousActiveBlockId, 0.3);
                return newMap;
              });
              // Clear the flag after transition completes
              newlyTransitionedBlocksRef.current.delete(previousActiveBlockId);
              gsapAnimationsRef.current.delete(previousActiveBlockId);
              }
            }
          );
          
          gsapAnimationsRef.current.set(previousActiveBlockId, animation);
        } else {
          // If element not found yet, set opacity in state and wait for element
          setBlockOpacities((prev) => {
            const newMap = new Map(prev);
            newMap.set(previousActiveBlockId, 1.0);
            return newMap;
          });
        }
      }
    }

    previousActiveBlockIdRef.current = currentActiveBlockId;
  }, [activeBlock, timeline]);

  // Handle blocks that were marked as newly transitioned but element wasn't ready
  useEffect(() => {
    newlyTransitionedBlocksRef.current.forEach((nodeInstanceId) => {
      const blockElement = blockElementRefs.current.get(nodeInstanceId);
      const currentOpacity = blockOpacities.get(nodeInstanceId);
      
      // If element exists and opacity is 1.0 (still transitioning), start GSAP animation
      if (blockElement && currentOpacity === 1.0) {
        // Kill any existing animation
        const existingAnimation = gsapAnimationsRef.current.get(nodeInstanceId);
        if (existingAnimation) {
          existingAnimation.kill();
        }
        
        // Animate to 30% opacity
        const animation = gsap.fromTo(
          blockElement,
          { opacity: 1.0 },
          {
            opacity: 0.3,
            duration: 0.8,
            ease: "power2.out",
            immediateRender: true,
            onComplete: () => {
            setBlockOpacities((prev) => {
              const newMap = new Map(prev);
              newMap.set(nodeInstanceId, 0.3);
              return newMap;
            });
            newlyTransitionedBlocksRef.current.delete(nodeInstanceId);
            gsapAnimationsRef.current.delete(nodeInstanceId);
            }
          }
        );
        
        gsapAnimationsRef.current.set(nodeInstanceId, animation);
      }
    });
  }, [blockOpacities, timeline]);

  // Update all blocks' opacity when scroll-based multiplier changes (except newly transitioned ones)
  useEffect(() => {
    // Do not run scroll-based animations while auto-scrolling to center the active block
    if (isAutoScrolling) return;
    const targetOpacity = scrollBasedOpacityMultiplier === 1.0 ? 1.0 : 0.3;
    
    timeline
      .filter((entry) => entry.variant === "snapshot")
      .forEach((entry) => {
        // Skip newly transitioned blocks - they must complete their time-based animation first
        if (newlyTransitionedBlocksRef.current.has(entry.nodeInstanceId)) {
          return;
        }
        
        const blockElement = blockElementRefs.current.get(entry.nodeInstanceId);
        
        if (blockElement) {
          // Kill any existing animation (but not transition animations - they're already excluded above)
          const existingAnimation = gsapAnimationsRef.current.get(entry.nodeInstanceId);
          if (existingAnimation) {
            existingAnimation.kill();
          }
          
          // Animate to target opacity
          const animation = gsap.to(blockElement, {
            opacity: targetOpacity,
            duration: 0.3,
            ease: "power1.inOut",
            onComplete: () => {
              setBlockOpacities((prev) => {
                const newMap = new Map(prev);
                newMap.set(entry.nodeInstanceId, targetOpacity);
                return newMap;
              });
              gsapAnimationsRef.current.delete(entry.nodeInstanceId);
            }
          });
          
          gsapAnimationsRef.current.set(entry.nodeInstanceId, animation);
        } else {
          // If element not found, update state directly
          setBlockOpacities((prev) => {
            const newMap = new Map(prev);
            newMap.set(entry.nodeInstanceId, targetOpacity);
            return newMap;
          });
        }
      });
  }, [scrollBasedOpacityMultiplier, isAutoScrolling]);
  useEffect(() => {
    const updateOpacity = () => {
      const container = document.getElementById("renderer-container");
      if (!container || !activeBlockRef.current) {
        setScrollBasedOpacityMultiplier(1.0);
        return;
      }

      // While auto-scrolling to center active block, disable dimming (force 1.0)
      if (isAutoScrolling) {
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
        setScrollBasedOpacityMultiplier(0.3);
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
  }, [activeBlock, isAutoScrolling]);

  // Cleanup GSAP animations on unmount
  useEffect(() => {
    return () => {
      // Kill all GSAP animations on unmount
      gsapAnimationsRef.current.forEach((animation) => {
        animation.kill();
      });
      gsapAnimationsRef.current.clear();
      blockElementRefs.current.clear();
      if (containerScrollTweenRef.current) {
        containerScrollTweenRef.current.kill();
        containerScrollTweenRef.current = null;
      }
    };
  }, []);
  const handleContinue = (
    nodeInstanceId: NodeInstanceId,
    data?: any,
    componentProps?: any
  ) => {
    // For input components, data is passed via onSubmit
    onContinue(nodeInstanceId, data);
  };

  // Render pending placeholder
  const renderPendingPlaceholder = (index: number) => {
    console.log("[ RENDERER PENDING ]", {
      index,
      activeBlockId: activeBlock?.["node-instance-id"],
      status: activeBlock?.status,
    });
    return <PendingDots key={`pending-${index}`} />;
  };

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
        // Prevent browser scroll anchoring from causing tiny jumps when items are inserted above
        overflowAnchor: 'none',
        // Keep stable bottom padding to avoid layout shifts when history first appears
        paddingBottom: '50vh',
      }}
    >
        {/* History blocks with per-block opacity control */}
        {timeline
          .filter((entry) => entry.variant === "snapshot")
          .map((entry) => {
            // Props are already fully resolved when stored in BlockHistory by ActiveBlockProcessor
            return (
              <div
                key={entry.nodeInstanceId}
                ref={(el) => {
                  if (el) {
                    blockElementRefs.current.set(entry.nodeInstanceId, el);
                    // Only set initial opacity once per element to avoid resets on re-render
                    if (!initializedBlocksRef.current.has(entry.nodeInstanceId)) {
                      const storedOpacity = blockOpacities.get(entry.nodeInstanceId);
                      if (storedOpacity !== undefined) {
                        gsap.set(el, { opacity: storedOpacity });
                      } else {
                        // Set default opacity based on current scroll multiplier
                        const defaultOpacity = scrollBasedOpacityMultiplier === 1.0 ? 1.0 : 0.3;
                        gsap.set(el, { opacity: defaultOpacity });
                      }
                      initializedBlocksRef.current.add(entry.nodeInstanceId);
                    }
                  } else {
                    blockElementRefs.current.delete(entry.nodeInstanceId);
                    initializedBlocksRef.current.delete(entry.nodeInstanceId);
                  }
                }}
              >
                <ComponentMapper
                  key={entry.nodeInstanceId}
                  componentKey={entry.componentKey}
                  props={entry.props}
                  variant="snapshot"
                  nodeInstanceId={entry.nodeInstanceId}
                  indexInTimeline={entry.index}
                  shouldAnimate={false}
                />
              </div>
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

