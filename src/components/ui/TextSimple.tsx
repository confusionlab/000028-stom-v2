"use client";

import React from "react";

export interface TextSimpleProps {
  text: string;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
}

export const TextSimple: React.FC<TextSimpleProps> = ({
  text,
  variant = "active",
  shouldAnimate = false,
  indexInTimeline,
}) => {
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

