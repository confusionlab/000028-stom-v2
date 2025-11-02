"use client";

import React, { useState } from "react";

export interface TextInputProps {
  prompt: string;
  response?: string;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  onSubmit?: (data: any) => void;
}

export const TextInput: React.FC<TextInputProps> = ({
  prompt,
  response,
  variant = "active",
  shouldAnimate = false,
  onSubmit,
}) => {
  const [value, setValue] = useState("");

  const handleSubmit = () => {
    if (value.trim() && onSubmit) {
      // Submit as object matching inputDataSchema: { response: string }
      onSubmit({ response: value });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
  };

  if (variant === "snapshot" && response) {
    return (
      <div className="opacity-40 transition-opacity duration-300">
        <p className="text-gray-600 dark:text-gray-400 mb-2">{prompt}</p>
        <p className="text-lg text-gray-800 dark:text-gray-200 bg-gray-100 dark:bg-gray-800 px-4 py-2 rounded-lg">
          {response}
        </p>
      </div>
    );
  }

  return (
    <div
      className="transition-opacity duration-300"
      style={{
        animation: shouldAnimate ? "fadeIn 0.3s ease-in" : undefined,
      }}
    >
      <p className="text-gray-600 dark:text-gray-400 mb-2">{prompt}</p>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        className="w-full px-4 py-3 text-lg text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        placeholder="Type your response..."
        rows={4}
        autoFocus
      />
      <button
        onClick={handleSubmit}
        disabled={!value.trim()}
        className="mt-3 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        Continue
      </button>
    </div>
  );
};

