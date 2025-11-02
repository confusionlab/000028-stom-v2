"use client";

import React from "react";
import { TextSimple } from "./ui/TextSimple";
import { TextHeading } from "./ui/TextHeading";
import { TextInput } from "./ui/TextInput";
import { CardsSingleSelect } from "./ui/CardsSingleSelect";
import { CardsMultiSelect } from "./ui/CardsMultiSelect";

export interface ComponentProps {
  componentKey: string;
  props: Record<string, any>;
  variant?: "active" | "snapshot";
  shouldAnimate?: boolean;
  nodeInstanceId: string;
  indexInTimeline: number;
  onSubmit?: (data: any) => void;
  resumeFocus?: boolean;
  onContinue?: () => void;
}

export const ComponentMapper: React.FC<ComponentProps> = (componentProps) => {
  const { componentKey, props: componentPropsData, ...rest } = componentProps;

  // Map component key to actual component
  const [componentId, version] = componentKey.split("@");

  switch (componentId) {
    case "text-simple":
      return <TextSimple {...componentPropsData} {...rest} onContinue={componentProps.onContinue} />;

    case "text-heading":
      return <TextHeading {...componentPropsData} {...rest} onContinue={componentProps.onContinue} />;

    case "text-input":
      return <TextInput {...componentPropsData} {...rest} />;

    case "cards-single-select":
      return <CardsSingleSelect {...componentPropsData} {...rest} />;

    case "cards-multi-select":
      return <CardsMultiSelect {...componentPropsData} {...rest} />;

    default:
      return (
        <div className="p-4 bg-yellow-100 dark:bg-yellow-900 rounded-lg">
          <p className="text-yellow-800 dark:text-yellow-200">
            Unknown component: {componentKey}
          </p>
        </div>
      );
  }
};

