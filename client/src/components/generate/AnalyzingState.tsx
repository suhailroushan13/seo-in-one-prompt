"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { SiteFavicon } from "@/components/generate/SiteFavicon";

/** Time-based stages — the request is a single call, so this paces the wait honestly. */
const STAGES = [
  { label: "Fetching your page", at: 0 },
  { label: "Reading structure & tech stack", at: 2.5 },
  { label: "Searching competitors & keywords", at: 7 },
  { label: "Writing your prompt", at: 15 },
] as const;

/** Eases toward ~94% over ~30s and never claims to be finished. */
function progressFor(seconds: number): number {
  return Math.min(94, Math.round(94 * (1 - Math.exp(-seconds / 11))));
}

interface AnalyzingStateProps {
  domain: string;
  onCancel: () => void;
}

export function AnalyzingState({ domain, onCancel }: AnalyzingStateProps) {
  const [elapsed, setElapsed] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
    const started = performance.now();
    const timer = window.setInterval(() => {
      setElapsed((performance.now() - started) / 1000);
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const activeIndex = STAGES.reduce(
    (current, stage, index) => (elapsed >= stage.at ? index : current),
    0
  );
  const progress = progressFor(elapsed);
  const active = STAGES[activeIndex];

  return (
    <section
      aria-labelledby="analyzing-heading"
      aria-busy="true"
      className="animate-fade-up mx-auto w-full max-w-2xl"
    >
      <div className="bezel shadow-(--shadow-lift)">
        <div className="overflow-hidden">
          {/* Domain header */}
          <div className="flex items-center gap-3 border-b border-border px-5 py-4 sm:px-6">
            <SiteFavicon domain={domain} />
            <div className="min-w-0 flex-1">
              <h1
                id="analyzing-heading"
                ref={headingRef}
                tabIndex={-1}
                className="truncate text-[15px] font-semibold tracking-[-0.01em] outline-none"
              >
                <span className="text-muted-foreground max-sm:sr-only">Analyzing </span>
                {domain}
              </h1>
              <p className="tabular font-mono text-xs text-muted-foreground">
                <span className="sm:hidden">Analyzing · </span>
                {Math.floor(elapsed)}s · usually under 30s
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel analysis"
              className="btn btn-ghost min-h-11 min-w-11 shrink-0 px-2.5 sm:min-h-9 sm:px-3"
            >
              <X className="size-4" strokeWidth={1.75} aria-hidden />
              <span className="max-sm:hidden">Cancel</span>
            </button>
          </div>

          <div className="px-5 pt-5 sm:px-6">
            <Progress
              value={progress}
              aria-label="Analysis progress"
              className="[&_[data-slot=progress-indicator]]:bg-foreground [&_[data-slot=progress-indicator]]:duration-700"
            />
          </div>

          {/* Stages */}
          <ol className="space-y-1 px-3 py-4 sm:px-4">
            {STAGES.map((stage, index) => {
              const done = index < activeIndex;
              const current = index === activeIndex;
              return (
                <li
                  key={stage.label}
                  className={`flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors duration-300 ${
                    current ? "bg-muted text-foreground" : done ? "text-foreground" : "text-muted-foreground/70"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${
                      done
                        ? "border-transparent bg-brand-muted text-brand"
                        : current
                          ? "border-border-strong bg-background"
                          : "border-border bg-transparent"
                    }`}
                  >
                    {done ? (
                      <Check className="size-3" strokeWidth={2.5} />
                    ) : current ? (
                      <Loader2 className="size-3 animate-spin" strokeWidth={2} />
                    ) : (
                      <span className="size-1 rounded-full bg-border-strong" />
                    )}
                  </span>
                  <span className={current ? "font-medium" : undefined}>{stage.label}</span>
                  <span className="sr-only">
                    {done ? "(done)" : current ? "(in progress)" : "(pending)"}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Skeleton of the preview that's coming */}
          <div aria-hidden className="space-y-2.5 border-t border-border bg-surface-muted/50 px-5 py-5 sm:px-6">
            {["72%", "92%", "58%", "84%"].map((width, index) => (
              <span
                key={width}
                className="block h-2 animate-shimmer rounded-full bg-[linear-gradient(90deg,var(--muted)_0%,var(--border-strong)_50%,var(--muted)_100%)] bg-size-[200%_100%]"
                style={{ width, animationDelay: `${index * 120}ms` }}
              />
            ))}
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {active.label}…
      </p>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        We only read public pages. Nothing is published or changed on your site.
      </p>
    </section>
  );
}
