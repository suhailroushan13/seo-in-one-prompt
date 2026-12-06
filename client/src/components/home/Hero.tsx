import Link from "next/link";
import { ArrowRight, Copy, FileText, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UrlForm } from "@/components/generate/UrlForm";

/** The ten numbered sections of the delivered prompt (titles match the prompt builder). */
const SECTIONS = [
  "Keyword mapping",
  "Domain & branding",
  "Technical SEO",
  "HTML & meta tags",
  "Favicon & assets",
  "Core Web Vitals",
  "Framework SEO",
  "UX & navigation",
  "Analytics",
  "Content clusters",
];

/** Illustrative values only — the real prompt is generated from your page. */
const OVERVIEW: Array<[string, string]> = [
  ["Brand Name", "Acme Analytics"],
  ["Domain", "acme.dev"],
  ["Project Type", "SaaS landing page"],
  ["Tech Stack", "Next.js · Tailwind"],
  ["Target Audience", "Product & growth teams"],
];

/** Deterministic widths so the locked lines never shift between renders. */
const LOCKED_LINES = ["86%", "72%", "92%", "64%", "78%"];

function PromptPreview() {
  return (
    <div className="bezel shadow-[var(--shadow-float)]">
      <div className="overflow-hidden">
        {/* Window chrome */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-4 py-2.5">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full border border-border-strong bg-background" />
            <span className="size-2.5 rounded-full border border-border-strong bg-background" />
            <span className="size-2.5 rounded-full border border-border-strong bg-background" />
          </div>
          <div className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <FileText className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
            <span className="truncate">seo-prompt.md</span>
          </div>
          <Badge variant="outline" className="h-6 gap-1.5 px-2 font-mono text-[10px] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden />
            Ready
          </Badge>
        </div>

        <div className="grid sm:grid-cols-[13rem_minmax(0,1fr)]">
          {/* Section index */}
          <ol className="hidden border-r border-border py-3 sm:block">
            {SECTIONS.map((title, index) => (
              <li
                key={title}
                className={
                  index === 0
                    ? "mx-2 flex items-center gap-2.5 rounded-md bg-muted px-2.5 py-1.5 text-[12.5px] font-medium text-foreground"
                    : "mx-2 flex items-center gap-2.5 px-2.5 py-1.5 text-[12.5px] text-muted-foreground"
                }
              >
                <span className="tabular font-mono text-[10.5px] text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="truncate">{title}</span>
              </li>
            ))}
          </ol>

          {/* Prompt body */}
          <div className="relative min-w-0 px-5 py-5 font-mono text-[11.5px] leading-[1.75] sm:px-6 sm:text-[12px]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="eyebrow">Project overview</span>
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Copy className="size-3.5" strokeWidth={1.75} aria-hidden />
                Copy
              </span>
            </div>

            <dl className="space-y-0.5">
              {OVERVIEW.map(([key, value]) => (
                <div key={key} className="flex gap-3">
                  <dt className="w-32 shrink-0 text-muted-foreground">{key}</dt>
                  <dd className="min-w-0 truncate text-foreground">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex items-center gap-2">
              <span className="tabular text-muted-foreground">01.</span>
              <span className="font-medium text-foreground">SEO STRATEGY &amp; KEYWORD MAPPING</span>
            </div>
            <div className="mt-3 space-y-2.5" aria-hidden>
              {LOCKED_LINES.map((width, index) => (
                <span key={index} className="redacted block h-2" style={{ width }} />
              ))}
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-card to-transparent" />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-muted/60 px-4 py-2.5 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Lock className="size-3.5" strokeWidth={1.75} aria-hidden />
            Full text unlocks after checkout
          </span>
          <span className="tabular hidden font-mono sm:inline">10 sections</span>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="grid-backdrop pointer-events-none absolute inset-x-0 top-0 h-[640px]" />

      <div className="shell relative pt-20 pb-24 sm:pt-28 sm:pb-32">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <span className="pill animate-fade-in">
            <span className="relative flex size-1.5" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-brand" />
            </span>
            SEO implementation prompts for AI editors
          </span>

          <h1
            className="display animate-fade-up mt-7 text-5xl sm:text-6xl lg:text-7xl"
            style={{ animationDelay: "60ms" }}
          >
            Ship SEO that ranks.{" "}
            <span className="text-gradient">In one prompt.</span>
          </h1>

          <p
            className="lede animate-fade-up mt-6 max-w-2xl"
            style={{ animationDelay: "120ms" }}
          >
            Paste your URL. We analyze the page, research your keywords and
            competitors, and write a complete implementation prompt — metadata,
            schema, technical SEO and Core Web Vitals targets — ready to paste into
            Cursor, Claude, or any AI editor.
          </p>

          <div
            className="animate-fade-up mt-9 flex w-full justify-center"
            style={{ animationDelay: "180ms" }}
          >
            <UrlForm variant="hero" id="hero-url" />
          </div>

          <Link
            href="#how-it-works"
            className="animate-fade-up group mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            style={{ animationDelay: "220ms" }}
          >
            See how it works
            <ArrowRight
              className="size-3.5 transition-transform group-hover:translate-x-0.5"
              strokeWidth={1.75}
              aria-hidden
            />
          </Link>
        </div>

        <figure
          className="animate-fade-up mx-auto mt-16 max-w-4xl sm:mt-20"
          style={{ animationDelay: "280ms" }}
        >
          <figcaption className="sr-only">
            Preview of a generated SEO implementation prompt. The first sections
            are free to read; the full text unlocks after checkout.
          </figcaption>
          <div aria-hidden>
            <PromptPreview />
          </div>
        </figure>
      </div>
    </section>
  );
}
