"use client";

import React, { useEffect, useRef, useState } from "react";
import { Block } from "./Block";

export interface TextHeadingProps {
  smallText?: string;
  heading: string;
  textColor?: 'white' | 'black';
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  onContinue?: () => void;
}

export const TextHeading: React.FC<TextHeadingProps> = ({
  smallText,
  heading,
  textColor = 'black',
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
        className="text-center space-y-2"
      >
        {smallText && (
          <div 
            className="text-sm uppercase tracking-wider"
            style={{ 
              color: textColor === 'white' ? 'rgba(255, 255, 255, 0.75)' : 'rgba(55, 65, 81, 0.9)',
              transition: 'color 0.3s ease'
            }}
          >
            {smallText}
          </div>
        )}
        <div 
          className="text-7xl"
          style={{ 
            color: textColor === 'white' ? '#ffffff' : '#111827',
            transition: 'color 0.3s ease'
          }}
        >
          {heading}
        </div>
      </div>
    </Block>
  );
};

