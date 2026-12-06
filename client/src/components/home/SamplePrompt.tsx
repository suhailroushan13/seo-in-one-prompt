import Link from "next/link";
import { ArrowRight, Check, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** The numbered banners of every generated prompt, in order (mirrors lib/promptBuilder). */
const OUTLINE = [
  { title: "SEO strategy & keyword mapping", lines: 3 },
  { title: "Domain & branding", lines: 2 },
  { title: "Technical SEO setup", lines: 3 },
  { title: "HTML & meta tags", lines: 3 },
  { title: "Favicon & assets", lines: 1 },
  { title: "Performance & Core Web Vitals", lines: 2 },
  { title: "Next.js / framework-specific SEO", lines: 2 },
  { title: "UX & navigation", lines: 2 },
  { title: "Analytics & tracking", lines: 1 },
  { title: "Content cluster plan", lines: 2 },
];

/** Deterministic widths so the redacted lines never shift between renders. */
const WIDTHS = ["94%", "78%", "86%", "62%", "90%", "70%", "82%"];

const PROMPT_SECTIONS = OUTLINE.map((section, index) => {
  const offset = OUTLINE.slice(0, index).reduce((sum, s) => sum + s.lines, 0);
  return {
    title: section.title,
    widths: Array.from(
      { length: section.lines },
      (_, i) => WIDTHS[(offset + i) % WIDTHS.length]
    ),
  };
});

const FACTS = [
  "Ten numbered sections, in the order an engineer would build them",
  "Plain structured text — works in Cursor, Claude Code, ChatGPT or Copilot",
  "Free preview of the first sections; the rest unlocks at checkout",
  "Shown on screen after checkout, with PDF and Markdown downloads",
];

export function SamplePrompt() {
  return (
    <section id="example-output" className="section scroll-mt-20 border-t border-border">
      <div className="shell grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow">Sample output</p>
          <h2 className="heading mt-4">Every section, written out.</h2>
          <p className="lede mt-4">
            This is the outline of what you receive. Every section is written
            from the analysis of your page — its stack, keywords, competitors and
            the issues we found — so it&rsquo;s specific to you, not a template.
          </p>

          <ul className="mt-8 space-y-3">
            {FACTS.map((fact) => (
              <li key={fact} className="flex items-start gap-3 text-sm leading-relaxed">
                <Check
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  strokeWidth={1.75}
                  aria-hidden
                />
                <span>{fact}</span>
              </li>
            ))}
          </ul>

          <Link href="/generate" className="btn btn-outline mt-9">
            Analyze your site
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>

        <div className="bezel min-w-0">
          <div className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
              <span className="truncate font-mono text-[11px] text-muted-foreground">
                your-domain.com · implementation prompt
              </span>
              <Badge variant="outline" className="h-6 gap-1.5 px-2 text-[11px] text-muted-foreground">
                <Lock strokeWidth={1.75} aria-hidden />
                Locked
              </Badge>
            </div>

            <ol aria-label="Sections included in every prompt" className="divide-y divide-border">
              {PROMPT_SECTIONS.map((section, index) => (
                <li key={section.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 px-5 py-4">
                  <span className="tabular pt-px font-mono text-[11px] text-muted-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium tracking-[-0.005em]">
                      {section.title}
                    </p>
                    <div className="mt-2.5 space-y-2" aria-hidden>
                      {section.widths.map((width, i) => (
                        <span
                          key={i}
                          className="redacted block h-1.5"
                          style={{ width }}
                        />
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <div className="flex items-center gap-2 border-t border-border bg-surface-muted/60 px-5 py-3 text-xs text-muted-foreground">
              <Lock className="size-3.5" strokeWidth={1.75} aria-hidden />
              The first sections are free to preview. The rest unlocks the moment your payment clears.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
