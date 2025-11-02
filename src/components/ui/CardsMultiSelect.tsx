"use client";

import React, { useState, useEffect } from "react";

export interface CardOption {
  id: string;
  label: string;
  description?: string;
}

export interface CardsMultiSelectProps {
  prompt: string;
  options: CardOption[];
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  selected?: string[];
  onSubmit?: (data: any) => void;
}

export const CardsMultiSelect: React.FC<CardsMultiSelectProps> = ({
  prompt,
  options,
  variant = "active",
  shouldAnimate = false,
  selected,
  onSubmit,
}) => {
  const [localSelected, setLocalSelected] = useState<Set<string>>(
    new Set(selected || [])
  );

  const handleToggle = (id: string) => {
    setLocalSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSubmit = () => {
    if (localSelected.size > 0 && onSubmit) {
      // Submit as object matching inputDataSchema: { selected: string[] }
      onSubmit({ selected: Array.from(localSelected) });
    }
  };

  // Handle keyboard shortcut for multi-select: Cmd/Ctrl+Enter
  useEffect(() => {
    if (variant === "active" && onSubmit) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (
          (e.metaKey || e.ctrlKey) &&
          e.key === "Enter" &&
          localSelected.size > 0
        ) {
          e.preventDefault();
          handleSubmit();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [variant, onSubmit, localSelected.size]);

  if (variant === "snapshot" && selected) {
    const selectedArray = Array.isArray(selected) ? selected : selected.selected || [];
    const selectedOptions = options.filter((opt) => selectedArray.includes(opt.id));
    return (
      <div className="opacity-40 transition-opacity duration-300">
        <p className="text-gray-600 dark:text-gray-400 mb-4">{prompt}</p>
        <div className="space-y-2">
          {selectedOptions.map((option) => (
            <div
              key={option.id}
              className="bg-gray-100 dark:bg-gray-800 px-4 py-3 rounded-lg"
            >
              <p className="font-semibold text-gray-900 dark:text-gray-100">
                {option.label}
              </p>
              {option.description && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {option.description}
                </p>
              )}
            </div>
          ))}
        </div>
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
      <p className="text-gray-600 dark:text-gray-400 mb-4">{prompt}</p>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {options.map((option) => {
          const isSelected = localSelected.has(option.id);
          return (
            <button
              key={option.id}
              onClick={() => handleToggle(option.id)}
              className={`flex-shrink-0 w-48 px-4 py-4 rounded-lg border-2 transition-all ${
                isSelected
                  ? "border-blue-500 bg-blue-50 dark:bg-blue-900"
                  : "border-gray-300 dark:border-gray-700 hover:border-blue-300"
              }`}
            >
              <div className="flex items-start gap-2">
                <div
                  className={`mt-1 w-5 h-5 rounded border-2 flex items-center justify-center ${
                    isSelected
                      ? "border-blue-500 bg-blue-500"
                      : "border-gray-400"
                  }`}
                >
                  {isSelected && (
                    <svg
                      className="w-3 h-3 text-white"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900 dark:text-gray-100">
                    {option.label}
                  </p>
                  {option.description && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      {option.description}
                    </p>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
      {localSelected.size > 0 && (
        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={handleSubmit}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            Continue ({localSelected.size} selected)
          </button>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Press Cmd+Enter or Ctrl+Enter to submit
          </p>
        </div>
      )}
    </div>
  );
};

