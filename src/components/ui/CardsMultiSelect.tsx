"use client";

import React, { useState, useEffect } from "react";
import { Block } from "./Block";
import Card from "./Card";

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
      <Block variant={variant} shouldAnimate={shouldAnimate}>
        <p className="text-foreground mb-4">{prompt}</p>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {selectedOptions.map((option) => (
            <Card
              key={option.id}
              textContent={option.label}
              textBottom={option.description}
              bgColor="#f3f4f6"
            />
          ))}
        </div>
      </Block>
    );
  }

  return (
    <Block variant={variant} shouldAnimate={shouldAnimate}>
      <p className="text-foreground mb-4">{prompt}</p>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {options.map((option) => {
          const isSelected = localSelected.has(option.id);
          return (
            <button
              key={option.id}
              onClick={() => handleToggle(option.id)}
              className="shrink-0 border-none bg-transparent p-0 cursor-pointer focus:outline-none relative"
            >
              <Card
                textContent={option.label}
                textBottom={option.description}
                bgColor={isSelected ? "#dbeafe" : "#ffffff"}
              />
              {isSelected && (
                <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center">
                  <svg
                    className="w-4 h-4 text-white"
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
                </div>
              )}
            </button>
          );
        })}
      </div>
      {localSelected.size > 0 && (
        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={handleSubmit}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity"
          >
            Continue ({localSelected.size} selected)
          </button>
          <p className="text-sm text-foreground">
            Press Cmd+Enter or Ctrl+Enter to submit
          </p>
        </div>
      )}
    </Block>
  );
};

