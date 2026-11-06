"use client";

import { cn } from "@bpsprovkaltara/design-system";
import { AlertCircle, Check } from "lucide-react";

export type FormStep = {
  id: string;
  label: string;
  description?: string;
};

export function FormStepper({
  steps,
  currentStep,
  onStepClick,
  stepErrors,
  className,
}: {
  steps: FormStep[];
  currentStep: number;
  /** Called when a completed or current step indicator is clicked. */
  onStepClick?: (index: number) => void;
  /** Step yang pernah dikunjungi dan punya error validasi (render lingkaran error). */
  stepErrors?: boolean[];
  className?: string;
}) {
  const activeStep = steps[currentStep];

  return (
    <nav aria-label="Langkah form" className={cn("w-full", className)}>
      <ol className="flex items-center">
        {steps.map((step, index) => {
          const isComplete = index < currentStep;
          const isCurrent = index === currentStep;
          const isError = !isCurrent && Boolean(stepErrors?.[index]);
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
                    isError && "bg-destructive/10 text-destructive ring-2 ring-destructive/30",
                    !isError &&
                      isComplete &&
                      "bg-brand-primary text-primary-foreground",
                    !isError &&
                      isCurrent &&
                      "bg-brand-primary text-primary-foreground ring-2 ring-brand-primary/30 ring-offset-2",
                    !isError &&
                      !isComplete &&
                      !isCurrent &&
                      "bg-surface-sunken text-content-tertiary"
                  )}
                >
                  {isError ? (
                    <AlertCircle className="h-4 w-4" aria-hidden />
                  ) : isComplete ? (
                    <Check className="h-4 w-4" aria-hidden />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    "hidden text-sm font-medium sm:inline",
                    isError
                      ? "text-destructive"
                      : isCurrent
                        ? "text-content-primary"
                        : isComplete
                          ? "text-content-secondary group-hover:text-content-primary"
                          : "text-content-tertiary"
                  )}
                >
                  {step.label}
                </span>
                {isError && (
                  <span className="sr-only">(langkah ini memiliki error)</span>
                )}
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
      <p className="mt-2 text-sm text-content-tertiary sm:hidden">
        Langkah {currentStep + 1} dari {steps.length} — {activeStep.label}
      </p>
    </nav>
  );
}
