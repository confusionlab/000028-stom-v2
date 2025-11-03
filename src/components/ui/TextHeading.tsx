"use client";

import React, { useEffect, useRef, useState } from "react";
import { Block } from "./Block";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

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
  const headingRef = useRef<HTMLDivElement>(null);
  const smallTextRef = useRef<HTMLDivElement>(null);
  const [topPadding, setTopPadding] = useState<number | undefined>(undefined);
  const hasAnimatedRef = useRef(false);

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

  // GSAP SplitText animation
  useEffect(() => {
    if (!shouldAnimate || variant !== "active") return;
    if (hasAnimatedRef.current) return;

    const latestElement = containerRef.current;
    if (!latestElement) return;

    // Check if already animated
    if (latestElement.getAttribute('data-animated') === '1') {
      hasAnimatedRef.current = true;
      return;
    }

    hasAnimatedRef.current = true;

    // Animate small text if present
    if (smallTextRef.current && smallText) {
      const split = new SplitText(smallTextRef.current, { type: "words" });
      const words = split.words;
      gsap.set(words, { opacity: 0, y: 50 });
      gsap.to(words, {
        opacity: 1,
        y: 0,
        duration: 1.2,
        stagger: 0.01,
        ease: "power2.out",
      });
    }

    // Animate heading
    if (headingRef.current) {
      const split = new SplitText(headingRef.current, { type: "words" });
      const words = split.words;
      gsap.set(words, { opacity: 0, y: 50 });
      gsap.to(words, {
        opacity: 1,
        y: 0,
        duration: 1.2,
        stagger: 0.01,
        ease: "power2.out",
        onComplete: () => {
          latestElement.setAttribute('data-animated', '1');
        },
      });
    } else {
      latestElement.setAttribute('data-animated', '1');
    }

    gsap.set(latestElement, { opacity: 1 });
  }, [shouldAnimate, variant]);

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
        className="text-center space-y-4"
      >
        {smallText && (
          <div ref={smallTextRef} className="text-sm uppercase tracking-wider text-foreground">
            {smallText}
          </div>
        )}
        <div ref={headingRef} className="text-7xl text-foreground">
          {heading}
        </div>
      </div>
    </Block>
  );
};

