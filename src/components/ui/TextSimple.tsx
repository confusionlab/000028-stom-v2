"use client";

import React, { useEffect } from "react";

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
    <div
      className={`transition-opacity duration-300 ${
        variant === "snapshot" ? "opacity-40" : "opacity-100"
      }`}
      style={{
        animation: shouldAnimate ? "fadeIn 0.3s ease-in" : undefined,
      }}
    >
      <p className="text-lg text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
        {text}
      </p>
    </div>
  );
};

