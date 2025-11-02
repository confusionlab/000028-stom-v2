"use client";

import React, { useState } from "react";

export interface CardOption {
  id: string;
  label: string;
  description?: string;
}

export interface CardsSingleSelectProps {
  prompt: string;
  options: CardOption[];
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  selected?: string;
  onSubmit?: (data: any) => void;
}

export const CardsSingleSelect: React.FC<CardsSingleSelectProps> = ({
  prompt,
  options,
  variant = "active",
  shouldAnimate = false,
  selected,
  onSubmit,
}) => {
  const [localSelected, setLocalSelected] = useState(selected);

  const handleSelect = (id: string) => {
    setLocalSelected(id);
  };

  const handleSubmit = () => {
    if (localSelected && onSubmit) {
      // Submit as object matching inputDataSchema: { selected: string }
      onSubmit({ selected: localSelected });
    }
  };

  if (variant === "snapshot" && selected) {
    const selectedOption = options.find((opt) => opt.id === selected);
    return (
      <div className="opacity-40 transition-opacity duration-300">
        <p className="text-gray-600 dark:text-gray-400 mb-4">{prompt}</p>
        <div className="bg-gray-100 dark:bg-gray-800 px-4 py-3 rounded-lg">
          <p className="font-semibold text-gray-900 dark:text-gray-100">
            {selectedOption?.label}
          </p>
          {selectedOption?.description && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {selectedOption.description}
            </p>
          )}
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
        {options.map((option) => (
          <button
            key={option.id}
            onClick={() => handleSelect(option.id)}
            className={`flex-shrink-0 w-48 px-4 py-4 rounded-lg border-2 transition-all ${
              localSelected === option.id
                ? "border-blue-500 bg-blue-50 dark:bg-blue-900"
                : "border-gray-300 dark:border-gray-700 hover:border-blue-300"
            }`}
          >
            <p className="font-semibold text-gray-900 dark:text-gray-100">
              {option.label}
            </p>
            {option.description && (
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {option.description}
              </p>
            )}
          </button>
        ))}
      </div>
      {localSelected && (
        <button
          onClick={handleSubmit}
          className="mt-3 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          Continue
        </button>
      )}
    </div>
  );
};

