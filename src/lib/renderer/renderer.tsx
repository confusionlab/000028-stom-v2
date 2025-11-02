"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import { ComponentMapper } from "@/components/ComponentMapper";
import type { BlockHistoryEntry, ActiveBlock, NodeInstanceId } from "../types";
import { useAllData } from "../stores/dataKVStore";
import { resolveAllInterpolations } from "../data/interpolationHelper";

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
  
  // Get all data for interpolation resolution
  const allData = useAllData(sessionId);
  
  // Build data map for interpolation
  const dataMap = useMemo(() => {
    if (!allData) return new Map<string, any[]>();
    
    const map = new Map<string, any[]>();
    allData.forEach((dataKV) => {
      // Convert instances array to the format expected by interpolation
      const instances = dataKV.instances.map(inst => inst.data);
      map.set(dataKV.dataId, instances);
    });
    return map;
  }, [allData]);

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

  // Auto-scroll to active block when it becomes active (if user isn't scrolling)
  useEffect(() => {
    if (
      activeBlock?.status === "active" &&
      activeBlockRef.current &&
      !userScrolling
    ) {
      const container = document.getElementById("renderer-container");
      if (container && activeBlockRef.current) {
        const activeRect = activeBlockRef.current.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const containerCenter = containerRect.top + containerRect.height / 2;
        const activeCenter = activeRect.top + activeRect.height / 2;

        // Only scroll if active block center is not near viewport center
        if (Math.abs(activeCenter - containerCenter) > 100) {
          activeBlockRef.current.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }
      }
    }
  }, [activeBlock?.status, userScrolling]);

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
      const containerCenter = containerRect.top + containerRect.height / 2;
      const activeCenter = activeRect.top + activeRect.height / 2;

      // If active block center is below viewport center, set all to 100% opacity
      if (activeCenter > containerCenter + 50) {
        setHistoryOpacity(1.0);
      } else if (activeCenter < containerCenter - 40) {
        setHistoryOpacity(0.4);
      } else {
        // Between thresholds, keep current opacity (hysteresis)
        // Don't change opacity
      }
    };

    const container = document.getElementById("renderer-container");
    if (container) {
      container.addEventListener("scroll", updateOpacity);
      updateOpacity();
      return () => container.removeEventListener("scroll", updateOpacity);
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
      className="flex items-center justify-center py-8"
    >
      <div className="flex gap-2">
        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }} />
        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }} />
      </div>
    </div>
  );

  return (
    <div
      id="renderer-container"
      className="w-full h-screen overflow-y-auto bg-gray-50 dark:bg-black"
      style={{ padding: 0 }}
    >
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* History blocks with opacity control */}
        <div style={{ opacity: historyOpacity, transition: "opacity 0.3s" }}>
          {timeline
            .filter((entry) => entry.variant === "snapshot")
            .map((entry) => {
              // Resolve interpolations in snapshot props (e.g., response prop containing data path)
              const resolvedProps = resolveAllInterpolations(entry.props, dataMap);
              return (
                <ComponentMapper
                  key={entry.nodeInstanceId}
                  componentKey={entry.componentKey}
                  props={resolvedProps}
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
    </div>
  );
};

