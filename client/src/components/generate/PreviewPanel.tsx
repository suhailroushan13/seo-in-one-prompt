"use client";

import { forwardRef } from "react";
import Link from "next/link";
import {
  Check,
  FileText,
  Lock,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { SiteFavicon } from "@/components/generate/SiteFavicon";
import { splitList } from "@/components/generate/analysisClient";
import type {
  AnalysisResponse,
  AnalysisSource,
  PreviewSection,
} from "@/lib/analysis";
import { DELIVERABLES, formatPrice } from "@/lib/product";
import { shortSectionLabel } from "@/lib/promptSections";

const ICON = { strokeWidth: 1.75, "aria-hidden": true } as const;
const pad = (value: number) => String(value).padStart(2, "0");
const numberFormat = new Intl.NumberFormat("en-US");

/** How many lines of each locked section we draw (blurred) before summarising the rest. */
const LOCKED_LINE_CAP = 9;

function lockedCount(data: AnalysisResponse): number {
  return Math.max(0, data.preview.totalSections - data.preview.unlockedSections);
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

export function SourceBadge({ source }: { source: AnalysisSource }) {
  return source === "ai" ? (
    <Badge variant="outline" className="h-6 gap-1.5 px-2 text-[11px] text-foreground">
      <Sparkles {...ICON} />
      AI analysis
    </Badge>
  ) : (
    <Badge variant="outline" className="h-6 gap-1.5 px-2 text-[11px] text-muted-foreground">
      <span className="size-1.5 rounded-full bg-muted-foreground/60" aria-hidden />
      Basic analysis
    </Badge>
  );
}

interface PreviewHeaderProps {
  data: AnalysisResponse;
  refineOpen: boolean;
  onToggleRefine: () => void;
  onReset: () => void;
}

export const PreviewHeader = forwardRef<HTMLHeadingElement, PreviewHeaderProps>(
  function PreviewHeader({ data, refineOpen, onToggleRefine, onReset }, headingRef) {
    return (
      <header className="animate-fade-up flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <SiteFavicon domain={data.domain} className="size-11 rounded-xl" />
          <div className="min-w-0">
            <p className="eyebrow">Your preview</p>
            <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="min-w-0 truncate text-2xl font-semibold tracking-[-0.025em] outline-none sm:text-3xl"
              >
                {data.domain}
              </h1>
              <SourceBadge source={data.source} />
            </div>
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <button
            type="button"
            onClick={onToggleRefine}
            aria-expanded={refineOpen}
            aria-controls="refine-panel"
            className="btn btn-outline min-h-11 px-3 sm:min-h-10 sm:px-4"
          >
            <SlidersHorizontal className="size-4" {...ICON} />
            {refineOpen ? "Hide details" : "Refine details"}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="btn btn-ghost min-h-11 px-3 sm:min-h-10 sm:px-4"
          >
            <RotateCcw className="size-4" {...ICON} />
            <span className="sm:hidden">New URL</span>
            <span className="hidden sm:inline">Analyze another URL</span>
          </button>
        </div>
      </header>
    );
  }
);

/* ------------------------------------------------------------------ */
/* Insights                                                            */
/* ------------------------------------------------------------------ */

function InsightRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 py-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6">
      <dt className="eyebrow pt-1 text-[10.5px]">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function InsightsCard({ data }: { data: AnalysisResponse }) {
  const { insights, form } = data;
  const primary = form.primaryKw.trim() || insights.keywords[0] || "";
  const formSecondary = splitList(form.secondaryKw);
  const secondary = (formSecondary.length ? formSecondary : insights.keywords.slice(1))
    .filter((keyword) => keyword.toLowerCase() !== primary.toLowerCase())
    .slice(0, 10);
  const formCompetitors = splitList(form.competitors);
  const competitors = (formCompetitors.length ? formCompetitors : insights.competitors).slice(0, 8);
  const tech = insights.detectedTech.slice(0, 10);
  const issues = insights.issues.slice(0, 8);

  return (
    <section aria-labelledby="insights-title" className="card-surface overflow-hidden">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <p className="eyebrow">What we found</p>
        <h2 id="insights-title" className="mt-2 text-lg font-semibold tracking-[-0.015em]">
          Site insights
        </h2>
        {insights.summary && (
          <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">
            {insights.summary}
          </p>
        )}
      </div>

      <dl className="mt-2 divide-y divide-border border-t border-border px-5 sm:px-6">
        {tech.length > 0 && (
          <InsightRow label="Detected tech">
            <ul className="flex flex-wrap gap-1.5">
              {tech.map((item) => (
                <li key={item}>
                  <Badge variant="outline" className="h-6 px-2 font-mono text-[11px]">
                    {item}
                  </Badge>
                </li>
              ))}
            </ul>
          </InsightRow>
        )}
        {primary && (
          <InsightRow label="Keywords">
            <ul className="flex flex-wrap gap-1.5">
              <li>
                <Badge className="h-6 gap-1.5 px-2 text-[11px]">
                  <span className="sr-only">Primary:</span>
                  {primary}
                </Badge>
              </li>
              {secondary.map((keyword) => (
                <li key={keyword}>
                  <Badge variant="outline" className="h-6 px-2 text-[11px] text-muted-foreground">
                    {keyword}
                  </Badge>
                </li>
              ))}
            </ul>
          </InsightRow>
        )}
        {competitors.length > 0 && (
          <InsightRow label="Competitors">
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[12.5px] text-foreground">
              {competitors.map((competitor) => (
                <li key={competitor} className="min-w-0 break-all">
                  {competitor}
                </li>
              ))}
            </ul>
          </InsightRow>
        )}
      </dl>

      <div className="border-t border-border bg-surface-muted/50 px-5 py-5 sm:px-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-semibold tracking-[-0.01em]">Issues found</h3>
          <span className="tabular font-mono text-xs text-muted-foreground">
            {issues.length} {issues.length === 1 ? "issue" : "issues"}
          </span>
        </div>
        {issues.length ? (
          <ul className="mt-3 space-y-2.5">
            {issues.map((issue) => (
              <li key={issue} className="flex items-start gap-2.5 text-sm leading-relaxed">
                <TriangleAlert
                  className="mt-[3px] size-3.5 shrink-0 text-warning"
                  strokeWidth={2}
                  aria-hidden
                />
                <span className="sr-only">Issue:</span>
                <span className="min-w-0 text-pretty">{issue}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
            <Check className="mt-[3px] size-3.5 shrink-0 text-brand" strokeWidth={2} aria-hidden />
            No obvious on-page issues spotted. The full prompt still covers every
            section in depth.
          </p>
        )}
        {issues.length > 0 && (
          <p className="mt-4 text-xs text-muted-foreground">
            Your full prompt includes the fix for each of these.
          </p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Prompt preview                                                      */
/* ------------------------------------------------------------------ */

/** The section's own "N." prefix as a mono numeral; unnumbered intro/overview get a dash. */
function sectionNumeral(section: PreviewSection): string {
  const match = section.title?.match(/^\s*(\d+)\./);
  return match ? pad(Number(match[1])) : "—";
}

function SectionTitle({ section }: { section: PreviewSection }) {
  const label = section.title ? shortSectionLabel(section.title) : "Introduction";
  return (
    <div className="flex items-center gap-2.5">
      <span className="tabular w-4 shrink-0 font-mono text-[11px] text-muted-foreground">
        {sectionNumeral(section)}
      </span>
      <h3 className="min-w-0 truncate font-mono text-[12px] font-medium tracking-wide text-foreground uppercase">
        {label}
      </h3>
      {section.locked && (
        <>
          <Lock className="size-3 shrink-0 text-muted-foreground" {...ICON} />
          <span className="sr-only">(locked)</span>
        </>
      )}
    </div>
  );
}

/** The checkout page for a draft. Every unlock CTA navigates here. */
export function checkoutHref(data: AnalysisResponse): string {
  return `/checkout/${encodeURIComponent(data.draftId)}`;
}

interface PromptPreviewProps {
  data: AnalysisResponse;
}

export function PromptPreview({ data }: PromptPreviewProps) {
  const { preview } = data;
  const unlocked = preview.sections.filter((section) => !section.locked);
  const locked = preview.sections.filter((section) => section.locked);
  const remaining = lockedCount(data);

  return (
    <section aria-labelledby="prompt-preview-title" className="bezel">
      <div className="overflow-hidden">
        {/* Window chrome */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="hidden gap-1 min-[400px]:flex">
              <span className="size-2 rounded-full bg-border-strong" />
              <span className="size-2 rounded-full bg-border-strong" />
              <span className="size-2 rounded-full bg-border-strong" />
            </span>
            <FileText className="size-3.5 shrink-0 text-muted-foreground" {...ICON} />
            <h2
              id="prompt-preview-title"
              className="min-w-0 truncate font-mono text-xs font-normal text-muted-foreground"
            >
              <span className="sr-only">Prompt preview: </span>
              {data.domain} · seo-prompt.md
            </h2>
          </div>
          <span className="tabular shrink-0 font-mono text-[11px] text-muted-foreground">
            {preview.unlockedSections}/{preview.totalSections} unlocked
          </span>
        </div>

        {/* Unlocked sections, in full */}
        <div className="divide-y divide-border">
          {unlocked.map((section) => (
            <article key={section.index} className="px-4 py-5 sm:px-6">
              <SectionTitle section={section} />
              <pre className="prompt-scroll mt-3 text-[12.5px] leading-[1.7] text-foreground/90">
                {section.body}
              </pre>
            </article>
          ))}
        </div>

        {/* Locked sections: real titles, scrambled bodies, blurred */}
        {locked.length > 0 && (
          <div className="relative min-h-[24rem] border-t border-border">
            <p className="sr-only">
              {remaining} more sections are locked. Their titles are listed below; the
              text unlocks after checkout.
            </p>
            <div className="divide-y divide-border">
              {locked.map((section) => {
                const lines = section.body.split("\n");
                const shown = lines.slice(0, LOCKED_LINE_CAP).join("\n");
                const hidden = Math.max(0, (section.lines || lines.length) - LOCKED_LINE_CAP);
                return (
                  <article key={section.index} className="px-4 py-5 sm:px-6">
                    <SectionTitle section={section} />
                    <pre
                      aria-hidden
                      className="prompt-scroll pointer-events-none mt-3 overflow-hidden text-[12.5px] leading-[1.7] text-foreground/45 blur-[4px] select-none dark:text-foreground/55"
                    >
                      {shown}
                    </pre>
                    {hidden > 0 && (
                      <p aria-hidden className="tabular mt-2 font-mono text-[11px] text-muted-foreground/70">
                        + {hidden} more lines
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Fade out at the bottom */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-card to-transparent"
            />

            {/* Unlock card, pinned while the locked area scrolls past */}
            <div className="pointer-events-none absolute inset-0 flex justify-center px-3 pt-10 pb-10 sm:px-6">
              <UnlockCard
                className="pointer-events-auto sticky top-[max(6rem,calc(50vh-9rem))] self-start"
                remaining={remaining}
                wordCount={preview.wordCount}
                href={checkoutHref(data)}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-border bg-surface-muted/60 px-4 py-2.5 text-[11px] text-muted-foreground sm:px-5">
          <Lock className="size-3.5 shrink-0" {...ICON} />
          Locked text is placeholder — the real prompt is only sent after payment.
        </div>
      </div>
    </section>
  );
}

function UnlockCard({
  remaining,
  wordCount,
  href,
  className = "",
}: {
  remaining: number;
  wordCount: number;
  href: string;
  className?: string;
}) {
  return (
    <div
      className={`w-full max-w-sm rounded-2xl border border-border bg-card/95 p-5 text-center shadow-(--shadow-float) supports-backdrop-filter:backdrop-blur-md sm:p-6 ${className}`}
    >
      <span className="mx-auto flex size-10 items-center justify-center rounded-xl border border-border bg-surface-muted text-foreground">
        <Lock className="size-4" {...ICON} />
      </span>
      <p className="mt-4 text-base font-semibold tracking-[-0.015em]">
        {remaining} more {remaining === 1 ? "section" : "sections"} locked
      </p>
      <p className="tabular mt-1 font-mono text-xs text-muted-foreground">
        {numberFormat.format(wordCount)} words in your full prompt
      </p>
      <Link href={href} className="btn btn-solid mt-5 min-h-11 w-full">
        Unlock full prompt — {formatPrice()}
      </Link>
      <p className="mt-2.5 text-xs text-muted-foreground">
        One-time · delivered instantly + by email
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Summary (lg sticky) + mobile CTA bar                                */
/* ------------------------------------------------------------------ */

export function UnlockSummary({ data }: { data: AnalysisResponse }) {
  const { form, preview } = data;
  const rows = [
    { label: "Brand", value: form.brandName.trim() },
    { label: "Domain", value: data.domain },
    { label: "Keyword", value: form.primaryKw.trim() },
    { label: "Page type", value: form.pageType },
    {
      label: "Sections",
      value: `${preview.unlockedSections} of ${preview.totalSections} unlocked`,
    },
  ];

  return (
    <div className="card-surface overflow-hidden">
      <div className="p-5">
        <p className="eyebrow">Full prompt</p>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="tabular font-mono text-3xl font-medium tracking-tight">
            {formatPrice()}
          </span>
          <span className="text-xs text-muted-foreground">one-time</span>
        </div>
        <p className="tabular mt-1 text-[13px] text-muted-foreground">
          {numberFormat.format(preview.wordCount)} words, written for your page.
        </p>
        <Link href={checkoutHref(data)} className="btn btn-solid mt-4 min-h-10 w-full">
          Unlock full prompt
        </Link>
      </div>

      <Separator />

      <dl className="space-y-2.5 p-5 text-[13px]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
            <dd
              className={`min-w-0 truncate text-right ${
                row.value ? "text-foreground" : "text-muted-foreground/60"
              }`}
            >
              {row.value || "—"}
            </dd>
          </div>
        ))}
      </dl>

      <Separator />

      <ul className="space-y-2 p-5">
        {DELIVERABLES.map((item) => (
          <li
            key={item}
            className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground"
          >
            <Check className="mt-0.5 size-3.5 shrink-0 text-brand" strokeWidth={2} aria-hidden />
            {item}
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-2 border-t border-border bg-surface-muted/60 px-5 py-3 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0" {...ICON} />
        Hosted checkout · delivered by email
      </div>
    </div>
  );
}

export function MobileUnlockBar({ data }: { data: AnalysisResponse }) {
  const remaining = lockedCount(data);
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-(--shadow-float) supports-backdrop-filter:backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-2xl items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="tabular font-mono text-base font-medium leading-tight">{formatPrice()}</p>
          <p className="truncate text-xs text-muted-foreground">
            {remaining} sections locked · one-time
          </p>
        </div>
        <Link href={checkoutHref(data)} className="btn btn-solid min-h-11 shrink-0 px-4">
          <Lock className="size-4" {...ICON} />
          Unlock prompt
        </Link>
      </div>
    </div>
  );
}
