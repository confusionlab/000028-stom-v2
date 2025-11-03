"use client";

import React, { useState } from "react";
import { Block } from "./Block";

export interface TextInputProps {
  prompt: string;
  response?: string;
  textColor?: 'white' | 'black';
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  onSubmit?: (data: any) => void;
}

export const TextInput: React.FC<TextInputProps> = ({
  prompt,
  response,
  textColor = 'black',
  variant = "active",
  shouldAnimate = false,
  onSubmit,
}) => {
  const [value, setValue] = useState("");

  const handleSubmit = () => {
    if (value.trim() && onSubmit) {
      // Submit as object matching inputDataSchema: { value: string }
      onSubmit({ value: value });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
  };

  const textColorValue = textColor === 'white' ? '#ffffff' : '#1f2937';
  const promptColorValue = textColor === 'white' ? 'rgba(255, 255, 255, 0.75)' : 'rgba(75, 85, 99, 0.8)';

  // Snapshot mode: display response value (no input field)
  if (variant === "snapshot") {
    // Handle response - it should be a string after interpolation resolution
    // But add safety check in case it's still an object
    let displayValue: React.ReactNode = null;
    
    if (typeof response === "string") {
      displayValue = response;
    } else if (response && typeof response === "object") {
      // Fallback: if response is an object, try to extract string value
      const responseObj = response as { value?: string; response?: string; [key: string]: any };
      const extractedValue = responseObj.value || responseObj.response;
      
      if (extractedValue !== undefined) {
        displayValue = typeof extractedValue === "string" ? extractedValue : JSON.stringify(extractedValue);
      }
    }
    
    if (!displayValue) {
      return null;
    }
    
    return (
      <Block variant={variant} shouldAnimate={shouldAnimate}>
        <div className="space-y-4">
          <div className="prompt-text italic text-3xl" style={{ color: promptColorValue, transition: 'color 0.3s ease' }}>
            {prompt}
          </div>
          <div className="font-serif text-3xl leading-relaxed" style={{ color: textColorValue, transition: 'color 0.3s ease' }}>
            {displayValue}
          </div>
        </div>
      </Block>
    );
  }

  // Active mode: show input field (response prop should be empty string, not displayed)
  return (
    <Block variant={variant} shouldAnimate={shouldAnimate}>
      <div className="space-y-4">
        <div className="prompt-text italic text-3xl" style={{ color: promptColorValue, transition: 'color 0.3s ease' }}>
          {prompt}
        </div>
        <div className="space-y-2" data-1p-ignore>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full font-serif text-3xl leading-relaxed resize-none focus:outline-none"
            style={{
              color: textColorValue,
              backgroundColor: 'transparent',
              border: 'none',
              transition: 'color 0.3s ease'
            }}
            placeholder="Write your response here..."
            rows={4}
            autoFocus
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
          />
        </div>
      </div>
    </Block>
  );
};

