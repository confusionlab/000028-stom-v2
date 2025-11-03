"use client";

import React, { useState, useEffect, useRef } from "react";
import { Block } from "./Block";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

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
  const promptRef = useRef<HTMLDivElement>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  // GSAP SplitText animation for prompt
  useEffect(() => {
    if (!shouldAnimate || variant !== "active") return;
    if (isAnimating) return;

    setIsAnimating(true);
    const latestElement = containerRef.current;
    if (!latestElement) {
      setIsAnimating(false);
      return;
    }

    const promptElement = promptRef.current;
    if (promptElement) {
      const split = new SplitText(promptElement, { type: "words" });
      const words = split.words;
      gsap.set(words, { opacity: 0, y: 50 });
      gsap.to(words, {
        opacity: 1,
        y: 0,
        duration: 1.2,
        stagger: 0.01,
        ease: "power2.out",
        onComplete: () => {
          latestElement.setAttribute('data-animated', '1');
          setIsAnimating(false);
        },
      });
    } else {
      setIsAnimating(false);
    }

    gsap.set(latestElement, { opacity: 1 });
  }, [shouldAnimate, variant, prompt, isAnimating]);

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
          <div ref={promptRef} className="prompt-text italic text-3xl text-foreground">
            {prompt}
          </div>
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
        <div ref={promptRef} className="prompt-text italic text-3xl text-foreground">
          {prompt}
        </div>
        <div className="space-y-2" data-1p-ignore>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full font-serif text-3xl leading-relaxed resize-none focus:outline-none text-foreground bg-transparent border-none"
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

