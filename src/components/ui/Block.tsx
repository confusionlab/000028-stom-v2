"use client";

import React from "react";

export interface BlockProps {
  children: React.ReactNode;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Base Block component that provides consistent max-width and padding
 * for display and input blocks.
 */
export const Block: React.FC<BlockProps> = ({
  children,
  variant = "active",
  shouldAnimate = false,
  className = "",
  style = {},
}) => {
  return (
    <div
      className={`max-w-3xl mx-auto py-8 transition-opacity duration-300 ${
        variant === "snapshot" ? "opacity-40" : "opacity-100"
      } ${className}`}
      style={{
        animation: shouldAnimate ? "fadeIn 0.3s ease-in" : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

