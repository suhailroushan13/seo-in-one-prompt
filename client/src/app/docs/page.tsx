import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { DELIVERABLES, formatPrice } from "@/lib/product";

const description =
  "How the SEO prompt generator works: how your URL is analyzed, what the optional refine fields control, what the delivered prompt contains, how delivery and re-download work, and how to run the prompt in your AI editor.";

export const metadata: Metadata = {
  title: "Documentation",
  description,
  alternates: { canonical: "/docs" },
  openGraph: {
    title: "Documentation | SEO Prompt Generator",
    description,
    url: "/docs",
  },
};

const SECTIONS = [
  {
    id: "overview",
    title: "Overview",
    paragraphs: [
      "This tool turns the URL of one web page into a complete SEO implementation prompt — a structured document an AI coding assistant can execute directly, or a developer can follow as a specification.",
      "Paste a URL and we analyze the page, then show you a free preview: the opening sections in full, and the titles of the rest. Paying unlocks the whole prompt. The full text is built and kept on our server — it is never sent to your browser until the payment is confirmed.",
    ],
  },
  {
    id: "analysis",
    title: "How your URL is analyzed",
    paragraphs: [
      "We fetch the page you submit and read what any visitor or search engine can see: the title, meta description, headings, canonical and robots tags, structured data, and signals of the framework and hosting behind it.",
      "AI with web search then infers the rest — brand, page type, primary and secondary keywords, search intent, audience, competitors, tone — and lists concrete SEO issues found on the page. These insights are shown with your preview, and the full prompt includes a fix for each issue.",
      "We only read public pages and public search results. Nothing on your site is changed, and no login, code access, or analytics access is needed. If AI analysis is unavailable, a basic analysis based on the page itself is used instead, and the preview is labelled accordingly.",
    ],
  },
  {
    id: "refine",
    title: "Refining the details (optional)",
    list: [
      ["When to use it", "Only if the analysis got something wrong or you want to steer it. Refine details opens a four-step editor prefilled with everything we inferred; Update preview rebuilds the prompt from your edits."],
      ["Brand name and domain", "Required, and prefilled from your page. They anchor titles, canonical URLs, sitemap entries, and Organization schema."],
      ["Page type", "Selects the schema types, intent framing, and content structure the prompt recommends."],
      ["Primary keyword", "Required, and exactly one. Every other section maps back to it so pages never cannibalise each other."],
      ["Secondary keywords", "Used as supporting and LSI terms across H2s and body copy."],
      ["Search intent and audience", "Set tone, reading level, and the shape of the FAQ block."],
      [
        "Competitor domains",
        <>
          For a new product, browse{" "}
          <a href="https://shipx.live/" className="font-medium text-foreground underline underline-offset-4">
            recent launches on ShipX
          </a>{" "}
          to find products that solve the same problem for your audience. Enter their
          website domains, separated by commas, for the gap analysis.
        </>,
      ],
      ["Content style, tone, length", "Control voice and target word count for the copy the prompt asks for."],
      ["Technical options", "Rendering strategy, structured data, sitemap approach, image format, load target, CDN, analytics, and robots rules are written into the prompt verbatim."],
    ],
  },
  {
    id: "delivery",
    title: "Delivery",
    paragraphs: [
      `Payment is ${formatPrice()}, once, through a hosted checkout. Card details never reach our servers.`,
      "As soon as the payment is confirmed, the prompt appears on the receipt page, ready to copy or download as PDF, Markdown or plain text. The receipt page also gives you a permanent delivery link — save it, and you can reopen and re-download your prompt at any time. We don't send the prompt by email.",
      "Confirmation is driven by a signed webhook from the payment provider, so delivery still happens if you close the tab before the redirect completes.",
    ],
  },
  {
    id: "usage",
    title: "Running the prompt",
    list: [
      ["1. Open your AI editor", "Cursor, Claude Code, Windsurf, Copilot Chat, or plain ChatGPT all work."],
      ["2. Paste the whole prompt", "Do not trim sections — the later ones depend on decisions made in the earlier ones."],
      ["3. Work section by section", "Ask it to implement one numbered section at a time and review the diff before moving on."],
      ["4. Validate", "Run the generated JSON-LD through the Rich Results test and check Core Web Vitals in Lighthouse."],
    ],
  },
  {
    id: "privacy",
    title: "Data and privacy",
    paragraphs: [
      "There are no accounts and no passwords. Analyzing a URL creates a draft on our server holding the inferred details and the prompt built from them, so the preview and checkout work. Your browser keeps only the preview for the current tab session; Analyze another URL clears it.",
      "After purchase we store the order, your email, and the generated prompt so that delivery and re-download work. Orders expire automatically 60 days after creation.",
    ],
  },
] as const;

const pad = (value: number) => String(value).padStart(2, "0");

const TOC = [
  ...SECTIONS.map(({ id, title }) => ({ id, title })),
  { id: "deliverables", title: "What is delivered" },
];

export default function DocsPage() {
  return (
    <div className="shell py-20 sm:py-28">
      <div className="grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
        <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
          <nav aria-label="On this page">
            <p className="eyebrow">On this page</p>
            <ol className="mt-4 space-y-0.5 border-l border-border">
              {TOC.map((item, index) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="-ml-px flex items-baseline gap-2.5 border-l border-transparent py-1.5 pr-2 pl-3.5 text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                  >
                    <span className="tabular font-mono text-[11px] text-muted-foreground/70">
                      {pad(index + 1)}
                    </span>
                    {item.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="min-w-0 max-w-2xl">
          <header className="animate-fade-up">
            <p className="eyebrow">Documentation</p>
            <h1 className="display mt-5 text-4xl sm:text-5xl lg:text-6xl">How it all works</h1>
            <p className="lede mt-6">
              Everything worth knowing before and after you generate a prompt.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="h-6 px-2.5 font-mono text-[11px] tabular">
                {formatPrice()} one-time
              </Badge>
            </div>
          </header>

          {/* Mobile table of contents */}
          <nav
            aria-label="On this page"
            className="card-flat mt-10 p-4 lg:hidden"
          >
            <p className="eyebrow">On this page</p>
            <ol className="mt-3 grid gap-x-4 sm:grid-cols-2">
              {TOC.map((item, index) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="flex min-h-11 items-center gap-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <span className="tabular font-mono text-[11px]">{pad(index + 1)}</span>
                    {item.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="mt-16">
            {SECTIONS.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-title`}
                className="scroll-mt-24 border-t border-border py-12"
              >
                <p className="tabular font-mono text-xs text-muted-foreground">
                  {pad(index + 1)}
                </p>
                <h2
                  id={`${section.id}-title`}
                  className="mt-3 text-2xl font-semibold tracking-[-0.02em] sm:text-[1.75rem]"
                >
                  {section.title}
                </h2>
                {"paragraphs" in section &&
                  section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="mt-5 text-[15px] leading-7 text-pretty text-muted-foreground"
                    >
                      {paragraph}
                    </p>
                  ))}
                {"list" in section && (
                  <dl className="mt-6 divide-y divide-border border-y border-border">
                    {section.list.map(([term, definition]) => (
                      <div
                        key={term}
                        className="grid gap-1.5 py-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6"
                      >
                        <dt className="text-sm font-medium text-foreground">{term}</dt>
                        <dd className="text-sm leading-relaxed text-pretty text-muted-foreground">
                          {definition}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>
            ))}

            <section
              id="deliverables"
              aria-labelledby="deliverables-title"
              className="scroll-mt-24 border-t border-border pt-12"
            >
              <p className="tabular font-mono text-xs text-muted-foreground">
                {pad(SECTIONS.length + 1)}
              </p>
              <div className="bezel mt-4">
                <div className="p-6 sm:p-8">
                  <h2
                    id="deliverables-title"
                    className="text-xl font-semibold tracking-tight sm:text-2xl"
                  >
                    What is in the delivered prompt
                  </h2>
                  <Separator className="my-6" />
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {DELIVERABLES.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground"
                      >
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-brand"
                          strokeWidth={2}
                          aria-hidden
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <Link href="/generate" className="btn btn-solid max-sm:min-h-11">
                      Analyze your site
                      <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
                    </Link>
                    <span className="tabular font-mono text-xs text-muted-foreground">
                      {formatPrice()} · one-time
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </article>
      </div>
    </div>
  );
}
