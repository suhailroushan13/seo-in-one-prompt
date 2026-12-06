import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { formatPrice } from "@/lib/product";

export const FAQ_ITEMS = [
  {
    question: "What do I need to give you?",
    answer:
      "Just the URL of the page you want to rank. We fetch the page, detect your tech stack, and use AI with web search to infer your keywords, audience and competitors. If anything looks off, an optional Refine step lets you edit every detail before you pay.",
  },
  {
    question: "What do you read from my site?",
    answer:
      "Only what is publicly available: the page you submit and public search results about your market. We don't log in anywhere, don't need access to your code or analytics, and never change anything on your site.",
  },
  {
    question: "What exactly do I receive?",
    answer:
      "One complete SEO implementation prompt for your page, covering keyword strategy, metadata, structured data, content architecture, technical SEO, and Core Web Vitals targets. You can read the first sections free before paying; the full prompt arrives on screen straight after payment and by email as a PDF plus a Markdown file.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. There is no sign-up and no password. Your email is used to deliver the prompt and to look up your order if you need it resent.",
  },
  {
    question: "Which AI tools does the prompt work with?",
    answer:
      "Any of them. It is plain structured text — paste it into Cursor, Claude Code, ChatGPT, Windsurf, Copilot, or hand it to a developer as a specification.",
  },
  {
    question: "Is this a subscription?",
    answer: `No. It is ${formatPrice()} once, per prompt. There is nothing recurring and nothing to cancel.`,
  },
  {
    question: "The email never arrived. What now?",
    answer:
      "Check spam first. Your prompt also stays available on its delivery page — the link in your receipt — where you can re-download it or trigger a resend.",
  },
  {
    question: "Can I use it for more than one page?",
    answer:
      "The prompt is tailored to the URL you analyzed, and it works best that way. For a second page type, analyze that URL and unlock a second prompt so the keyword mapping stays clean.",
  },
] as const;

export function Faq() {
  return (
    <section id="faq" className="section scroll-mt-20 border-t border-border first:border-t-0">
      <div className="shell grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div>
          <p className="eyebrow">FAQ</p>
          <h2 className="heading mt-4">Questions, answered.</h2>
          <p className="lede mt-4">
            Anything else?{" "}
            <a
              href="mailto:support@seopromptai.com"
              className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
            >
              Email support
            </a>
            .
          </p>
        </div>

        <Accordion className="border-y border-border">
          {FAQ_ITEMS.map((item) => (
            <AccordionItem key={item.question} value={item.question}>
              <AccordionTrigger className="items-center gap-4 rounded-none py-5 text-[15px] font-medium tracking-[-0.01em] hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/40">
                {item.question}
              </AccordionTrigger>
              <AccordionContent className="max-w-prose pb-6 text-sm leading-relaxed text-muted-foreground">
                <p>{item.answer}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
