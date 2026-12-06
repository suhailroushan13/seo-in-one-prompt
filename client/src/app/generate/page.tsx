"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert, RotateCcw, ScanSearch, Search, Unlock } from "lucide-react";
import { UrlForm } from "@/components/generate/UrlForm";
import { AnalyzingState } from "@/components/generate/AnalyzingState";
import { RefinePanel } from "@/components/generate/RefinePanel";
import {
  InsightsCard,
  MobileUnlockBar,
  PreviewHeader,
  PromptPreview,
  UnlockSummary,
} from "@/components/generate/PreviewPanel";
import {
  AnalysisRequestError,
  analyzeUrl,
  clearStoredAnalysis,
  loadStoredAnalysis,
  parseSiteUrl,
  saveStoredAnalysis,
  type ParsedSiteUrl,
} from "@/components/generate/analysisClient";
import type { AnalysisResponse } from "@/lib/analysis";
import { formatPrice } from "@/lib/product";

type Phase =
  | { kind: "booting" }
  | { kind: "idle" }
  | { kind: "analyzing"; domain: string }
  | { kind: "preview" }
  | { kind: "error"; raw: string; site: ParsedSiteUrl | null; message: string };

type FocusTarget = "input" | "preview" | "error" | null;

const HOW_IT_RUNS = [
  {
    Icon: ScanSearch,
    title: "We read your page",
    body: "Title, meta, headings, schema and tech stack. Public pages only.",
  },
  {
    Icon: Search,
    title: "We research around it",
    body: "Keywords, search intent and competitors for what you actually sell.",
  },
  {
    Icon: Unlock,
    title: "You preview, then unlock",
    body: `The first sections are free to read. ${formatPrice()} unlocks the full prompt.`,
  },
];

export default function GeneratePage() {
  return (
    <Suspense fallback={<div className="shell min-h-[70vh] py-14" aria-busy="true" />}>
      <GenerateFlow />
    </Suspense>
  );
}

function GenerateFlow() {
  const searchParams = useSearchParams();
  const urlParam = searchParams.get("url");

  const [phase, setPhase] = useState<Phase>({ kind: "booting" });
  const [data, setData] = useState<AnalysisResponse | null>(null);
  const [refineOpen, setRefineOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const controllerRef = useRef<AbortController | null>(null);
  /** The `?url=` value we already acted on, so URL syncing doesn't re-trigger. */
  const handledParamRef = useRef<string | null>(null);
  const bootedRef = useRef(false);
  const focusRef = useRef<FocusTarget>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorHeadingRef = useRef<HTMLHeadingElement>(null);

  /* -------------------------------------------------------------- */
  /* Analysis                                                        */
  /* -------------------------------------------------------------- */

  const startAnalysis = useCallback(async (site: ParsedSiteUrl, raw: string) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    handledParamRef.current = raw;

    // Keep the address bar shareable/refreshable without a navigation.
    const target = `/generate?url=${encodeURIComponent(raw)}`;
    if (`${window.location.pathname}${window.location.search}` !== target) {
      window.history.replaceState(null, "", target);
    }

    setRefineOpen(false);
    setAnnouncement("");
    setPhase({ kind: "analyzing", domain: site.domain });

    try {
      const result = await analyzeUrl(site.url, controller.signal);
      if (controller.signal.aborted) return;
      saveStoredAnalysis(result);
      setData(result);
      focusRef.current = "preview";
      setAnnouncement(`Preview ready for ${result.domain}.`);
      setPhase({ kind: "preview" });
    } catch (err) {
      if (controller.signal.aborted) return;
      focusRef.current = "error";
      setPhase({
        kind: "error",
        raw,
        site,
        message:
          err instanceof AnalysisRequestError
            ? err.message
            : "Network error. Check your connection and try again.",
      });
    }
  }, []);

  /** Interpret a `?url=` value: restore the matching saved preview or analyze it. */
  const handleParam = useCallback(
    (raw: string) => {
      handledParamRef.current = raw;
      const site = parseSiteUrl(raw);
      if (!site) {
        focusRef.current = "error";
        setPhase({
          kind: "error",
          raw,
          site: null,
          message: "Check the spelling. A website address looks like yourwebsite.com or https://yourwebsite.com/page.",
        });
        return;
      }
      const stored = loadStoredAnalysis();
      if (stored && stored.domain.replace(/^www\./, "") === site.domain) {
        setData(stored);
        setPhase({ kind: "preview" });
        return;
      }
      void startAnalysis(site, raw);
    },
    [startAnalysis]
  );

  // Abort on unmount. Also forget the handled param so a Strict Mode remount
  // (dev) re-issues the request it just aborted.
  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      handledParamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!bootedRef.current) {
      bootedRef.current = true;
      if (!urlParam) {
        const stored = loadStoredAnalysis();
        if (stored) {
          setData(stored);
          setPhase({ kind: "preview" });
        } else {
          setPhase({ kind: "idle" });
        }
        return;
      }
    }
    if (urlParam && urlParam !== handledParamRef.current) handleParam(urlParam);
  }, [urlParam, handleParam]);

  // Move focus to the new state's heading/input after it renders.
  useEffect(() => {
    const target = focusRef.current;
    if (!target) return;
    focusRef.current = null;
    requestAnimationFrame(() => {
      if (target === "input") inputRef.current?.focus();
      if (target === "preview") previewHeadingRef.current?.focus();
      if (target === "error") errorHeadingRef.current?.focus();
    });
  }, [phase, data]);

  const handleReset = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    handledParamRef.current = null;
    clearStoredAnalysis();
    window.history.replaceState(null, "", "/generate");
    setData(null);
    setRefineOpen(false);
    setAnnouncement("");
    focusRef.current = "input";
    setPhase({ kind: "idle" });
  }, []);

  const handleRefined = useCallback((next: AnalysisResponse) => {
    saveStoredAnalysis(next);
    setData(next);
    setRefineOpen(false);
    setAnnouncement("Preview updated with your details.");
    focusRef.current = "preview";
  }, []);

  /* -------------------------------------------------------------- */
  /* Render                                                          */
  /* -------------------------------------------------------------- */

  const showPreview = phase.kind === "preview" && data;

  return (
    <div className={`shell py-10 sm:py-14 ${showPreview ? "pb-28 lg:pb-14" : ""}`}>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>

      {phase.kind === "booting" && <div className="min-h-[60vh]" aria-busy="true" />}

      {phase.kind === "idle" && (
        <IdleView inputRef={inputRef} onAnalyze={(site, raw) => void startAnalysis(site, raw)} />
      )}

      {phase.kind === "analyzing" && (
        <div className="py-6 sm:py-12">
          <AnalyzingState domain={phase.domain} onCancel={handleReset} />
        </div>
      )}

      {phase.kind === "error" && (
        <ErrorView
          phase={phase}
          headingRef={errorHeadingRef}
          inputRef={inputRef}
          onRetry={() => phase.site && void startAnalysis(phase.site, phase.raw)}
          onAnalyze={(site, raw) => void startAnalysis(site, raw)}
          onReset={handleReset}
        />
      )}

      {showPreview && (
        <>
          <PreviewHeader
            ref={previewHeadingRef}
            data={data}
            refineOpen={refineOpen}
            onToggleRefine={() => setRefineOpen((open) => !open)}
            onReset={handleReset}
          />

          <div className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-8">
            <div className="animate-fade-up min-w-0 space-y-6" style={{ animationDelay: "80ms" }}>
              {refineOpen && (
                <RefinePanel
                  key={data.draftId}
                  data={data}
                  onUpdated={handleRefined}
                  onClose={() => setRefineOpen(false)}
                />
              )}
              <InsightsCard data={data} />
              <PromptPreview data={data} />
            </div>

            <aside
              aria-label="Order summary"
              className="animate-fade-up hidden min-w-0 lg:sticky lg:top-24 lg:block lg:self-start"
              style={{ animationDelay: "160ms" }}
            >
              <UnlockSummary data={data} />
            </aside>
          </div>

          <MobileUnlockBar data={data} />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Idle + error views                                                  */
/* ------------------------------------------------------------------ */

function IdleView({
  inputRef,
  onAnalyze,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  onAnalyze: (site: ParsedSiteUrl, raw: string) => void;
}) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center py-6 text-center sm:py-12">
      <p className="eyebrow animate-fade-up">Generate</p>
      <h1
        className="display animate-fade-up mt-4 text-4xl sm:text-5xl"
        style={{ animationDelay: "60ms" }}
      >
        Paste your URL.
        <br className="hidden sm:block" />{" "}
        <span className="text-gradient">Get your SEO prompt.</span>
      </h1>
      <p
        className="lede animate-fade-up mt-5 max-w-xl"
        style={{ animationDelay: "120ms" }}
      >
        We analyze the page, research keywords and competitors, and write a complete
        implementation prompt for it. Preview it free before you pay.
      </p>

      <div
        className="animate-fade-up mt-9 flex w-full justify-center"
        style={{ animationDelay: "180ms" }}
      >
        <UrlForm variant="hero" id="generate-url" inputRef={inputRef} onAnalyze={onAnalyze} />
      </div>

      <ol
        className="animate-fade-up mt-14 grid w-full gap-px overflow-hidden rounded-2xl border border-border bg-border text-left sm:grid-cols-3"
        style={{ animationDelay: "240ms" }}
      >
        {HOW_IT_RUNS.map(({ Icon, title, body }, index) => (
          <li key={title} className="bg-card p-5">
            <div className="flex items-center justify-between">
              <span className="tabular font-mono text-[11px] text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <Icon className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden />
            </div>
            <h2 className="mt-5 text-sm font-semibold tracking-[-0.01em]">{title}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ErrorView({
  phase,
  headingRef,
  inputRef,
  onRetry,
  onAnalyze,
  onReset,
}: {
  phase: Extract<Phase, { kind: "error" }>;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onRetry: () => void;
  onAnalyze: (site: ParsedSiteUrl, raw: string) => void;
  onReset: () => void;
}) {
  const title = phase.site
    ? `We couldn\u2019t analyze ${phase.site.domain}`
    : "That doesn\u2019t look like a URL";
  return (
    <section
      aria-labelledby="analysis-error-title"
      className="animate-fade-up mx-auto w-full max-w-xl py-6 sm:py-12"
    >
      <div className="card-surface overflow-hidden">
        <div className="p-6 sm:p-7">
          <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface-muted text-destructive">
            <CircleAlert className="size-4" strokeWidth={1.75} aria-hidden />
          </span>
          <h1
            id="analysis-error-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-5 text-xl font-semibold tracking-[-0.02em] break-words text-balance outline-none"
          >
            {title}
          </h1>
          <p role="alert" className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
            {phase.message}
          </p>
          {phase.site && (
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={onRetry} className="btn btn-solid min-h-11 sm:min-h-10">
                <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden />
                Try again
              </button>
              <button type="button" onClick={onReset} className="btn btn-ghost min-h-11 sm:min-h-10">
                Start over
              </button>
            </div>
          )}
        </div>
        <div className="border-t border-border bg-surface-muted/60 p-6 sm:p-7">
          <p className="field-label">
            {phase.site ? "Or try a different URL" : "Enter your website address"}
          </p>
          <UrlForm
            key={phase.raw}
            variant="compact"
            id="retry-url"
            inputRef={inputRef}
            defaultValue={phase.raw}
            onAnalyze={onAnalyze}
          />
        </div>
      </div>
    </section>
  );
}
