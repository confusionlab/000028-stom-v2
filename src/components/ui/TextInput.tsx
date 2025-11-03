"use client";

import React, { useState, useEffect, useRef } from "react";
import { gsap } from "gsap";
import { Block } from "./Block";
import { SplitTextAnimation } from "./SplitTextAnimation";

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
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hasAnimatedRef = useRef(false);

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

  // Auto-resize textarea based on content
  const adjustTextareaHeight = () => {
    if (inputRef.current) {
      // Reset height to auto to get accurate scrollHeight
      inputRef.current.style.height = "0px";
      inputRef.current.style.height = `${inputRef.current.scrollHeight}px`;
    }
  };

  // Adjust height when value changes
  useEffect(() => {
    if (variant === "active") {
      adjustTextareaHeight();
    }
  }, [value, variant]);

  // Animate input field when active
  useEffect(() => {
    if (variant !== "active" || !shouldAnimate || hasAnimatedRef.current) return;
    if (!inputRef.current) return;

    hasAnimatedRef.current = true;
    gsap.set(inputRef.current, { opacity: 0, y: 50 });
    gsap.to(inputRef.current, {
      opacity: 1,
      y: 0,
      duration: 1.2,
      ease: "power2.out",
      onComplete: () => {
        adjustTextareaHeight();
      },
    });
  }, [variant, shouldAnimate]);

  // Set initial height on mount
  useEffect(() => {
    if (variant === "active" && inputRef.current) {
      adjustTextareaHeight();
    }
  }, [variant]);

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
        <div ref={containerRef} className="space-y-4">
          <SplitTextAnimation
            shouldAnimate={shouldAnimate}
            variant={variant}
            containerRef={containerRef}
          >
            <div className="prompt-text italic text-3xl text-foreground">
              {prompt}
            </div>
          </SplitTextAnimation>
          <div className="font-serif text-3xl leading-relaxed text-foreground">
            {displayValue}
          </div>
        </div>
      </Block>
    );
  }

  // Active mode: show input field (response prop should be empty string, not displayed)
  return (
    <Block variant={variant} shouldAnimate={shouldAnimate}>
      <div ref={containerRef} className="space-y-4">
        <SplitTextAnimation
          shouldAnimate={shouldAnimate}
          variant={variant}
          containerRef={containerRef}
        >
          <div className="prompt-text italic text-3xl text-foreground">
            {prompt}
          </div>
        </SplitTextAnimation>
        <div className="space-y-2" data-1p-ignore>
          <textarea
            ref={inputRef}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              adjustTextareaHeight();
            }}
            onKeyDown={handleKeyDown}
            className="w-full font-serif text-3xl leading-relaxed resize-none focus:outline-none text-foreground bg-transparent border-none overflow-hidden"
            placeholder="Write your response here..."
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

