"use client";

import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

export interface SplitTextAnimationProps {
  children: React.ReactNode;
  shouldAnimate?: boolean;
  variant?: "active" | "snapshot";
  containerRef?: React.RefObject<HTMLElement | null>;
  onComplete?: () => void;
}

export const SplitTextAnimation: React.FC<SplitTextAnimationProps> = ({
  children,
  shouldAnimate = false,
  variant = "active",
  containerRef,
  onComplete,
}) => {
  const textRef = useRef<HTMLDivElement>(null);
  const splitRef = useRef<SplitText | null>(null);

  useEffect(() => {
    // For snapshot variant, just render plain text - no SplitText at all
    if (variant === "snapshot") {
      return;
    }

    // For active variant with animation
    if (variant === "active" && shouldAnimate) {
      const containerElement = containerRef?.current || textRef.current?.parentElement;
      if (!containerElement) return;

      const textElement = textRef.current;
      if (!textElement) return;

      // Capture original line-height before splitting
      const computedStyle = window.getComputedStyle(textElement);
      const originalLineHeight = computedStyle.lineHeight;

      const split = new SplitText(textElement, { type: "chars" });
      splitRef.current = split;
      const chars = split.chars;

      // Apply CSS to prevent character shifting and preserve line-height
      chars.forEach((char) => {
        if (char instanceof HTMLElement) {
          char.style.setProperty("font-kerning", "none");
          char.style.setProperty("text-rendering", "optimizeSpeed");
          char.style.setProperty("line-height", originalLineHeight);
          char.style.setProperty("margin", "0");
          char.style.setProperty("margin-top", "0");
          char.style.setProperty("margin-bottom", "0");
          char.style.setProperty("margin-left", "0");
          char.style.setProperty("margin-right", "0");
        }
      });

      gsap.set(chars, { opacity: 0, y: 50 });
      gsap.to(chars, {
        opacity: 1,
        y: 0,
        duration: 1.2,
        stagger: 0.01,
        ease: "power2.out",
        onComplete: () => {
          onComplete?.();
        },
      });
      gsap.set(containerElement, { opacity: 1 });
    }

    // Cleanup on unmount
    return () => {
      // No cleanup needed
    };
  }, [shouldAnimate, variant, containerRef, onComplete]);

  return <div ref={variant === "snapshot" ? undefined : textRef}>{children}</div>;
};

