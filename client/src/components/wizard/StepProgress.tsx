"use client";

import { Check } from "lucide-react";

interface StepProgressProps {
  currentStep: number;
  stepLabels: string[];
  /** Highest step the user has reached — anything up to it is navigable. */
  furthestStep: number;
  onStepClick: (step: number) => void;
}

/** Segmented progress: one thin bar per step, mono numerals, labels from `sm` up. */
export function StepProgress({
  currentStep,
  stepLabels,
  furthestStep,
  onStepClick,
}: StepProgressProps) {
  return (
    <nav aria-label="Progress">
      <ol className="flex gap-1.5 sm:gap-2">
        {stepLabels.map((label, index) => {
          const step = index + 1;
          const isActive = step === currentStep;
          const isDone = step < currentStep;
          const reachable = step <= furthestStep;

          return (
            <li key={label} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => reachable && onStepClick(step)}
                disabled={!reachable}
                aria-current={isActive ? "step" : undefined}
                aria-label={`Step ${step}: ${label}${isDone ? " (completed)" : ""}`}
                className="group flex w-full min-w-0 flex-col gap-2 rounded-md py-2 text-left disabled:cursor-not-allowed"
              >
                <span
                  aria-hidden
                  className={`h-[3px] w-full rounded-full transition-colors duration-300 ${
                    isDone || isActive
                      ? "bg-foreground"
                      : reachable
                        ? "bg-border-strong group-hover:bg-muted-foreground/50"
                        : "bg-border"
                  }`}
                />
                <span
                  aria-hidden
                  className={`flex min-w-0 items-center gap-1.5 text-xs transition-colors ${
                    isActive
                      ? "font-medium text-foreground"
                      : isDone
                        ? "text-muted-foreground group-hover:text-foreground"
                        : "text-muted-foreground/70"
                  }`}
                >
                  {isDone ? (
                    <Check className="size-3.5 shrink-0 text-brand" strokeWidth={2} />
                  ) : (
                    <span className="tabular font-mono text-[11px]">
                      {String(step).padStart(2, "0")}
                    </span>
                  )}
                  <span className={`truncate ${isActive ? "inline" : "hidden sm:inline"}`}>
                    {label}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
