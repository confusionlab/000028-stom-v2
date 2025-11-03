"use client";

import React, { useState } from "react";
import { Block } from "./Block";
import Card from "./Card";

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
      <Block variant={variant} shouldAnimate={shouldAnimate}>
        <p className="text-foreground mb-4">{prompt}</p>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {selectedOption && (
            <Card
              textContent={selectedOption.label}
              textBottom={selectedOption.description}
              bgColor="#f3f4f6"
            />
          )}
        </div>
      </Block>
    );
  }

  return (
    <Block variant={variant} shouldAnimate={shouldAnimate}>
      <p className="text-foreground mb-4">{prompt}</p>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {options.map((option) => (
          <button
            key={option.id}
            onClick={() => handleSelect(option.id)}
            className="shrink-0 border-none bg-transparent p-0 cursor-pointer focus:outline-none"
          >
            <Card
              textContent={option.label}
              textBottom={option.description}
              bgColor={localSelected === option.id ? "#dbeafe" : "#ffffff"}
            />
          </button>
        ))}
      </div>
      {localSelected && (
        <button
          onClick={handleSubmit}
          className="mt-3 px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity"
        >
          Continue
        </button>
      )}
    </Block>
  );
};

