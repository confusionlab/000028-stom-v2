"use client";

import React, { useEffect } from "react";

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
      {smallText && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
          {smallText}
        </p>
      )}
      <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
        {heading}
      </h2>
    </div>
  );
};

