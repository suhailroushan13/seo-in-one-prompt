import { Link2, ScanSearch, Unlock } from "lucide-react";
import { formatPrice } from "@/lib/product";

const STEPS = [
  {
    Icon: Link2,
    title: "Paste your URL",
    body: "That's the whole form. No questionnaire to fill in — just the address of the page you want to rank.",
  },
  {
    Icon: ScanSearch,
    title: "We analyze it",
    body: "We read the page, detect your stack, research keywords and competitors, and flag the SEO issues we find. You see a free preview of the prompt.",
  },
  {
    Icon: Unlock,
    title: `Unlock for ${formatPrice()}`,
    body: "One secure, hosted payment. The full prompt appears on screen, ready to copy or download as a PDF or Markdown file.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section scroll-mt-20 border-t border-border">
      <div className="shell">
        <div className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="heading mt-4">Three steps. No questionnaire.</h2>
          <p className="lede mt-4">
            No onboarding, no demo call, no account. Paste, preview, build — and
            refine any detail the analysis got wrong before you unlock.
          </p>
        </div>

        <ol className="mt-14 grid border-y border-border md:grid-cols-3 md:divide-x md:divide-border">
          {STEPS.map(({ Icon, title, body }, index) => (
            <li
              key={title}
              className="relative border-b border-border py-8 last:border-b-0 md:border-b-0 md:px-8 md:first:pl-0 md:last:pr-0"
            >
              <div className="flex items-center justify-between">
                <span className="tabular font-mono text-xs font-medium text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <Icon
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </div>
              <h3 className="mt-10 text-base font-semibold tracking-[-0.01em]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
