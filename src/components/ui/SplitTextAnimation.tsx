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
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (!shouldAnimate || variant !== "active") return;
    if (hasAnimatedRef.current) return;

    const containerElement = containerRef?.current || textRef.current?.parentElement;
    if (!containerElement) return;

    // Check if already animated
    if (containerElement.getAttribute('data-animated') === '1') {
      hasAnimatedRef.current = true;
      return;
    }

    const textElement = textRef.current;
    if (!textElement) return;

    hasAnimatedRef.current = true;

    const split = new SplitText(textElement, { type: "chars" });
    const chars = split.chars;
    
    gsap.set(chars, { opacity: 0, y: 50 });
    gsap.to(chars, {
      opacity: 1,
      y: 0,
      duration: 1.2,
      stagger: 0.01,
      ease: "power2.out",
      onComplete: () => {
        containerElement.setAttribute('data-animated', '1');
        onComplete?.();
      },
    });

    gsap.set(containerElement, { opacity: 1 });
  }, [shouldAnimate, variant, containerRef, onComplete]);

  return <div ref={textRef}>{children}</div>;
};

