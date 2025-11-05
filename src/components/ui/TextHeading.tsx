"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Block } from "./Block";
import { SplitTextAnimation } from "./SplitTextAnimation";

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
  useLayoutEffect(() => {
    const calculatePadding = () => {
      const container = containerRef.current;
      if (!container) return;
      
      const windowHeight = window.innerHeight;
      const headingHeight = container.offsetHeight;
      // Calculate padding to center the heading in the viewport
      const calculatedPadding = Math.max(0, (windowHeight - headingHeight) / 2);
      setTopPadding(calculatedPadding);
    };

    // Calculate padding on mount
    calculatePadding();

    // Recalculate on window resize
    const handleResize = () => {
      calculatePadding();
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [variant, heading, smallText]);

  return (
    <Block
      variant={variant}
      shouldAnimate={shouldAnimate}
      style={{
        paddingTop: topPadding !== undefined ? `${topPadding}px` : undefined,
      }}
    >
      <div 
        ref={containerRef}
        className="text-center space-y-4"
      >
        {smallText && (
          <SplitTextAnimation
            shouldAnimate={shouldAnimate}
            variant={variant}
            containerRef={containerRef}
          >
            <div className="text-sm uppercase tracking-wider text-foreground">
              {smallText}
            </div>
          </SplitTextAnimation>
        )}
        <SplitTextAnimation
          shouldAnimate={shouldAnimate}
          variant={variant}
          containerRef={containerRef}
        >
          <div className="text-7xl text-foreground">
            {heading}
          </div>
        </SplitTextAnimation>
      </div>
    </Block>
  );
};

