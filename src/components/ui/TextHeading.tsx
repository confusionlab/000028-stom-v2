"use client";

import React, { useEffect, useRef, useState } from "react";
import { Block } from "./Block";

export interface TextHeadingProps {
  smallText?: string;
  heading: string;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  onContinue?: () => void;
}

export const TextHeading: React.FC<TextHeadingProps> = ({
  smallText,
  heading,
  variant = "active",
  shouldAnimate = false,
  onContinue,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [topPadding, setTopPadding] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (variant === "active" && onContinue) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          onContinue();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [variant, onContinue]);

  // Calculate dynamic top padding to center content vertically
  useEffect(() => {
    const calculatePadding = () => {
      const container = containerRef.current;
      if (!container) return;
      
      // Use requestAnimationFrame to ensure DOM is fully rendered
      requestAnimationFrame(() => {
        const containerHeight = container.offsetHeight;
        const viewportHeight = window.innerHeight;
        const padding = Math.max(0, (viewportHeight - containerHeight) / 2);
        setTopPadding(padding);
      });
    };

    // Initial calculation after a small delay to ensure rendering
    const timeoutId = setTimeout(calculatePadding, 0);
    
    // Recalculate on resize
    window.addEventListener("resize", calculatePadding);
    
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("resize", calculatePadding);
    };
  }, [variant, heading, smallText]);

  return (
    <Block
      variant={variant}
      shouldAnimate={shouldAnimate}
      style={{
        paddingTop: topPadding !== undefined ? `${topPadding}px` : undefined,
      }}
    >
      <div ref={containerRef}>
        {smallText && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
            {smallText}
          </p>
        )}
        <h2 className="text-3xl text-gray-900 dark:text-gray-100">
          {heading}
        </h2>
      </div>
    </Block>
  );
};

