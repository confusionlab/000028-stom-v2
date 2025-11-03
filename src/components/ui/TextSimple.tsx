"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Block } from "./Block";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

export interface TextSimpleProps {
  text: string;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  onContinue?: () => void;
}

// Simple markdown parser for basic formatting
function parseMarkdown(content: string): React.ReactNode {
  if (!content) return null;

  // Split by lines to handle line breaks
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];

  lines.forEach((line, lineIndex) => {
    if (line.trim() === '') {
      elements.push(<br key={`br-${lineIndex}`} />);
      return;
    }

    // Handle bullet points (• prefix)
    if (line.trim().startsWith('• ')) {
      const bulletContent = line.trim().substring(2);
      elements.push(
        <div key={`bullet-${lineIndex}`} className="mb-1">
          <span className="mr-2">•</span>
          {parseInlineMarkdown(bulletContent)}
        </div>
      );
      return;
    }

    // Handle bold text ( **text** )
    const parsedLine = parseInlineMarkdown(line);
    elements.push(
      <div key={`line-${lineIndex}`} className="mb-2">
        {parsedLine}
      </div>
    );
  });

  return <>{elements}</>;
}

function parseInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let currentIndex = 0;

  // Match **bold** and *italic* patterns
  const patterns = [
    { regex: /\*\*(.+?)\*\*/g, tag: 'bold' },
    { regex: /\*(.+?)\*/g, tag: 'italic' },
  ];

  const matches: Array<{ start: number; end: number; content: string; tag: string }> = [];

  patterns.forEach(({ regex, tag }) => {
    let match;
    regex.lastIndex = 0; // Reset regex
    while ((match = regex.exec(text)) !== null) {
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
        content: match[1],
        tag,
      });
    }
  });

  // Sort matches by start position
  matches.sort((a, b) => a.start - b.start);

  // Remove overlapping matches (keep bold over italic)
  const filteredMatches = matches.filter((match, index) => {
    if (index === 0) return true;
    const prevMatch = matches[index - 1];
    return match.start >= prevMatch.end;
  });

  // Build React elements
  filteredMatches.forEach((match) => {
    // Add text before match
    if (match.start > currentIndex) {
      parts.push(text.substring(currentIndex, match.start));
    }

    // Add matched content
    if (match.tag === 'bold') {
      parts.push(<strong key={`bold-${match.start}`}>{match.content}</strong>);
    } else if (match.tag === 'italic') {
      parts.push(<em key={`italic-${match.start}`}>{match.content}</em>);
    }

    currentIndex = match.end;
  });

  // Add remaining text
  if (currentIndex < text.length) {
    parts.push(text.substring(currentIndex));
  }

  // If no matches, return original text
  if (parts.length === 0) {
    return text;
  }

  return <>{parts}</>;
}

export const TextSimple: React.FC<TextSimpleProps> = ({
  text,
  variant = "active",
  shouldAnimate = false,
  indexInTimeline,
  onContinue,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (variant === "active" && onContinue) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          onContinue();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [variant, onContinue]);

  // GSAP SplitText animation
  useEffect(() => {
    if (!shouldAnimate || variant !== "active") return;
    if (hasAnimatedRef.current) return;

    const latestElement = containerRef.current;
    if (!latestElement) return;

    // Check if already animated
    if (latestElement.getAttribute('data-animated') === '1') {
      hasAnimatedRef.current = true;
      return;
    }

    hasAnimatedRef.current = true;

    // Animate text content
    if (textRef.current) {
      const split = new SplitText(textRef.current, { type: "words" });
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
        },
      });
    } else {
      latestElement.setAttribute('data-animated', '1');
    }

    gsap.set(latestElement, { opacity: 1 });
  }, [shouldAnimate, variant]);

  const parsedContent = useMemo(() => parseMarkdown(text), [text]);

  return (
    <Block variant={variant} shouldAnimate={shouldAnimate}>
      <div ref={containerRef} className="py-10 text-3xl text-foreground">
        <div ref={textRef}>{parsedContent}</div>
      </div>
    </Block>
  );
};

