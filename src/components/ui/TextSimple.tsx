"use client";

import React, { useEffect } from "react";
import { Block } from "./Block";

export interface TextSimpleProps {
  text: string;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  onContinue?: () => void;
}

export const TextSimple: React.FC<TextSimpleProps> = ({
  text,
  variant = "active",
  shouldAnimate = false,
  indexInTimeline,
  onContinue,
}) => {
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

  return (
    <Block variant={variant} shouldAnimate={shouldAnimate}>
      <p className="text-lg text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
        {text}
      </p>
    </Block>
  );
};

