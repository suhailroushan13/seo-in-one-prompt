import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  CreditCard,
  Cpu,
  Link2,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SITE_NAME, SITE_URL, formatPrice } from "@/lib/product";

const description =
  "How it works: paste your URL, we analyze the page with AI and web search, you preview the prompt free, pay once to unlock it, then paste it into Cursor, Claude Code, or any AI editor.";

export const metadata: Metadata = {
  title: "How it works",
  description,
  alternates: { canonical: "/how" },
  openGraph: {
    title: `How it works | ${SITE_NAME}`,
    description,
    url: "/how",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — one prompt, full SEO plan`,
      },
    ],
  },
  twitter: { card: "summary_large_image", images: ["/og-image.png"] },
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "How it works", item: `${SITE_URL}/how` },
  ],
};

const howToJsonLd = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to generate and run an SEO implementation prompt",
  step: [
    { "@type": "HowToStep", name: "Paste the URL of your page" },
    { "@type": "HowToStep", name: "Review the analysis and free preview" },
    { "@type": "HowToStep", name: "Pay once through hosted checkout to unlock" },
    { "@type": "HowToStep", name: "Paste the prompt into your AI editor" },
    { "@type": "HowToStep", name: "Implement section by section and validate" },
  ],
};

const STEPS = [
  {
    Icon: Link2,
    title: "Paste your URL",
    body: "Enter the address of the page you want to rank. That is the only required input — no questionnaire, no account.",
  },
  {
    Icon: ScanSearch,
    title: "We analyze it",
    body: "We fetch the page and read its title, meta tags, headings, structured data and tech stack. AI with web search then infers your keywords, audience and competitors, and lists the SEO issues it found. We only read public pages and public search results.",
  },
  {
    Icon: SlidersHorizontal,
    title: "Preview, and refine if you like",
    body: "The first sections of your prompt are free to read. If the analysis got something wrong, open Refine details — the four-step editor, already filled in — and update the preview. It is optional.",
  },
  {
    Icon: CreditCard,
    title: "Unlock once",
    body: `${formatPrice()}, one time, through a hosted checkout. No account, no subscription, and card details never touch our servers.`,
  },
  {
    Icon: ClipboardCheck,
    title: "Collect your prompt",
    body: "It appears on the receipt page immediately and arrives by email as a PDF and a Markdown file. The delivery link stays live so you can re-download it later.",
  },
  {
    Icon: Cpu,
    title: "Run it in your editor",
    body: "Paste the whole prompt into Cursor, Claude Code, Windsurf, Copilot Chat, or ChatGPT. Implement one numbered section at a time and review each diff.",
  },
];

const TIPS = [
  {
    Icon: Sparkles,
    title: "Use a strong model",
    body: "Long structured prompts reward capable models. Claude Opus and Claude Sonnet follow the section ordering most reliably and produce consistent metadata and schema.",
  },
  {
    Icon: ShieldCheck,
    title: "Validate before you ship",
    body: "Run the generated JSON-LD through Google's Rich Results test, check the canonical and robots directives in the rendered HTML, then measure Core Web Vitals in Lighthouse.",
  },
  {
    Icon: ClipboardCheck,
    title: "Do not trim sections",
    body: "Later sections depend on decisions made in earlier ones — keyword mapping drives the content outline, which drives the schema. Paste it whole.",
  },
];

const pad = (value: number) => String(value).padStart(2, "0");

export default function HowItWorksPage() {
  return (
    <div className="relative isolate">
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={howToJsonLd} />

      <div
        aria-hidden
        className="grid-backdrop pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem]"
      />

      {/* Header */}
      <header className="shell pt-20 pb-16 sm:pt-28 sm:pb-20">
        <div className="max-w-3xl animate-fade-up">
          <p className="eyebrow">How it works</p>
          <h1 className="display mt-5 text-5xl sm:text-6xl lg:text-7xl">
            From blank page to shipped SEO.
          </h1>
          <p className="lede mt-6 max-w-2xl">
            One URL, one payment, and an implementation plan your AI editor can
            execute the same day.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="h-6 px-2.5 font-mono text-[11px] tabular">
              {formatPrice()} one-time
            </Badge>
            <Badge variant="outline" className="h-6 px-2.5 font-mono text-[11px]">
              No account
            </Badge>
            <Badge variant="outline" className="h-6 px-2.5 font-mono text-[11px]">
              PDF + Markdown
            </Badge>
          </div>
        </div>
      </header>

      {/* Steps */}
      <section aria-labelledby="steps-title" className="shell pb-24 sm:pb-32">
        <h2 id="steps-title" className="sr-only">
          The steps
        </h2>
        <ol className="border-b border-border">
          {STEPS.map(({ Icon, title, body }, index) => (
            <li
              key={title}
              className="grid animate-fade-up gap-4 border-t border-border py-10 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-8 sm:py-12 lg:grid-cols-[12rem_minmax(0,1fr)_auto]"
              style={{ animationDelay: `${80 + index * 60}ms` }}
            >
              <span className="tabular font-mono text-sm text-muted-foreground">
                {pad(index + 1)}
              </span>
              <div className="max-w-2xl">
                <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h3>
                <p className="mt-3 text-[15px] leading-7 text-pretty text-muted-foreground">
                  {body}
                </p>
              </div>
              <span className="hidden size-10 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground shadow-[var(--shadow-soft)] lg:flex">
                <Icon className="size-4" strokeWidth={1.75} aria-hidden />
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Tips */}
      <section aria-labelledby="tips-title" className="border-t border-border">
        <div className="shell section">
          <div className="max-w-2xl">
            <p className="eyebrow">Best results</p>
            <h2 id="tips-title" className="heading mt-4">
              Getting the most out of it
            </h2>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {TIPS.map(({ Icon, title, body }) => (
              <Card key={title} className="gap-0 p-6 shadow-[var(--shadow-soft)]">
                <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground">
                  <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
                <h3 className="mt-5 text-base font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
                  {body}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section aria-labelledby="cta-title" className="border-t border-border">
        <div className="shell section">
          <div className="bezel mx-auto max-w-3xl">
            <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div>
                <h2 id="cta-title" className="text-xl font-semibold tracking-tight">
                  Ready to build?
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Paste your URL and read the preview free before you decide.
                </p>
              </div>
              <Link href="/generate" className="btn btn-solid btn-lg shrink-0 max-sm:min-h-11">
                Analyze your site
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
