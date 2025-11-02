"use client";

import React from "react";

export interface TextHeadingProps {
  smallText?: string;
  heading: string;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
}

export const TextHeading: React.FC<TextHeadingProps> = ({
  smallText,
  heading,
  variant = "active",
  shouldAnimate = false,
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

