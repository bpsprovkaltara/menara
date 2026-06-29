"use client";

import { cn } from "@bpsprovkaltara/design-system";
import { Check } from "lucide-react";

export type FormStep = {
  id: string;
  label: string;
};

export function FormStepper({
  steps,
  currentStep,
  onStepClick,
  className,
}: {
  steps: FormStep[];
  currentStep: number;
  /** Called when a completed or current step indicator is clicked. */
  onStepClick?: (index: number) => void;
  className?: string;
}) {
  return (
    <nav aria-label="Langkah form" className={cn("w-full", className)}>
      <ol className="flex items-center">
        {steps.map((step, index) => {
          const isComplete = index < currentStep;
          const isCurrent = index === currentStep;
          const isClickable =
            onStepClick != null && (isComplete || isCurrent);

          return (
            <li
              key={step.id}
              className={cn(
                "flex items-center",
                index < steps.length - 1 && "flex-1"
              )}
            >
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onStepClick?.(index)}
                className={cn(
                  "group flex items-center gap-2",
                  isClickable && "cursor-pointer",
                  !isClickable && "cursor-default"
                )}
                aria-current={isCurrent ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium transition-colors",
                    isComplete &&
                      "bg-brand-primary text-primary-foreground",
                    isCurrent &&
                      "bg-brand-primary text-primary-foreground ring-2 ring-brand-primary/30 ring-offset-2",
                    !isComplete &&
                      !isCurrent &&
                      "bg-surface-sunken text-content-tertiary"
                  )}
                >
                  {isComplete ? (
                    <Check className="h-4 w-4" aria-hidden />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    "hidden text-sm font-medium sm:inline",
                    isCurrent
                      ? "text-content-primary"
                      : isComplete
                        ? "text-content-secondary group-hover:text-content-primary"
                        : "text-content-tertiary"
                  )}
                >
                  {step.label}
                </span>
              </button>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    "mx-3 hidden h-px flex-1 sm:block",
                    index < currentStep ? "bg-brand-primary" : "bg-border"
                  )}
                  aria-hidden
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
