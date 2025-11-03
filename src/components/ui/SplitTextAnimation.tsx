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
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    // Skip heavy SplitText initialization entirely for snapshot variant.
    // This renders plain text without per-character DOM wrapping or GSAP work.
    if (variant === "snapshot") return;

    // Initialize split once per instance so both active and snapshot share identical DOM
    if (hasInitializedRef.current) return;

    const containerElement = containerRef?.current || textRef.current?.parentElement;
    if (!containerElement) return;

    const textElement = textRef.current;
    if (!textElement) return;

    hasInitializedRef.current = true;

    const split = new SplitText(textElement, { type: "chars" });
    const chars = split.chars;
    
    if (variant === "active" && shouldAnimate) {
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
    } else {
      // Snapshot (or no animation): ensure final visual state without motion
      gsap.set(chars, { opacity: 1, y: 0 });
    }
  }, [shouldAnimate, variant, containerRef, onComplete]);

  return <div ref={textRef}>{children}</div>;
};

