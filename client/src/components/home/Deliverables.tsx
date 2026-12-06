import {
  Gauge,
  KeyRound,
  LayoutList,
  Link2,
  Settings2,
  Tags,
} from "lucide-react";

const ITEMS = [
  {
    Icon: KeyRound,
    title: "Keyword strategy",
    body: "One primary keyword, supporting terms, search intent, competitor set, and a cluster plan that avoids cannibalisation.",
  },
  {
    Icon: Tags,
    title: "Metadata & social",
    body: "Exact title, description, canonical, robots directives, Open Graph and Twitter card tags — written, not described.",
  },
  {
    Icon: LayoutList,
    title: "Content architecture",
    body: "H1/H2/H3 outline, word-count targets, comparison tables, and an FAQ block that mirrors your schema.",
  },
  {
    Icon: Link2,
    title: "Structured data",
    body: "Valid JSON-LD for Organization, WebSite, BreadcrumbList, FAQPage and your page-specific types.",
  },
  {
    Icon: Settings2,
    title: "Technical SEO",
    body: "Sitemap and robots files, per-route rendering strategy, image pipeline, internal linking, and i18n scope.",
  },
  {
    Icon: Gauge,
    title: "Core Web Vitals",
    body: "Concrete LCP, INP and CLS targets with the font, CSS, and code-splitting work needed to hit them.",
  },
];

export function Deliverables() {
  return (
    <section className="section border-t border-border">
      <div className="shell">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
          <div className="max-w-xl">
            <p className="eyebrow">What you get</p>
            <h2 className="heading mt-4">Ten sections. Nothing left to guess.</h2>
          </div>
          <p className="lede max-w-xl lg:justify-self-end">
            Every section is written as instructions an AI editor can execute
            directly — no summaries, no placeholders.
          </p>
        </div>

        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {ITEMS.map(({ Icon, title, body }) => (
            <article key={title} className="bg-card p-7 sm:p-8">
              <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground">
                <Icon className="size-4" strokeWidth={1.75} aria-hidden />
              </span>
              <h3 className="mt-6 text-[15px] font-semibold tracking-[-0.01em]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
