"use client";

import React from "react";

export interface PendingDotsProps {
  className?: string;
  dotSize?: "sm" | "md" | "lg";
  color?: "default" | "muted" | "primary";
}

/**
 * PendingDots component - displays an animated 3-dot loading indicator
 */
export const PendingDots: React.FC<PendingDotsProps> = ({
  className = "",
  dotSize = "md",
  color = "muted",
}) => {
  const sizeClasses = {
    sm: "w-1.5 h-1.5",
    md: "w-2 h-2",
    lg: "w-3 h-3",
  };

  const colorClasses = {
    default: "bg-foreground",
    muted: "bg-muted-foreground",
    primary: "bg-primary",
  };

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div className="flex gap-2">
        <div
          className={`${sizeClasses[dotSize]} ${colorClasses[color]} rounded-full animate-bounce`}
        />
        <div
          className={`${sizeClasses[dotSize]} ${colorClasses[color]} rounded-full animate-bounce`}
          style={{ animationDelay: "0.1s" }}
        />
        <div
          className={`${sizeClasses[dotSize]} ${colorClasses[color]} rounded-full animate-bounce`}
          style={{ animationDelay: "0.2s" }}
        />
      </div>
    </div>
  );
};

