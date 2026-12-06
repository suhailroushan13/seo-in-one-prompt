import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, Clock } from "lucide-react";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { SiteFavicon } from "@/components/generate/SiteFavicon";
import { SourceBadge } from "@/components/generate/PreviewPanel";
import { Separator } from "@/components/ui/separator";
import type { AnalysisSource } from "@/lib/analysis";
import { DRAFT_ID_PATTERN, findDraft, toAnalysisResponse } from "@/lib/drafts";
import { DELIVERABLES, formatPrice } from "@/lib/product";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

/** Everything the checkout page shows. Deliberately excludes the prompt. */
interface CheckoutDraft {
  draftId: string;
  url: string;
  domain: string;
  brandName: string;
  primaryKeyword: string;
  pageType: string;
  sectionCount: number;
  wordCount: number;
  source: AnalysisSource;
}

const numberFormat = new Intl.NumberFormat("en-US");

async function loadCheckoutDraft(draftId: string): Promise<CheckoutDraft | null> {
  if (!DRAFT_ID_PATTERN.test(draftId)) return null;
  const draft = await findDraft(draftId);
  if (!draft) return null;
  const { preview, form, insights } = toAnalysisResponse(draft);
  return {
    draftId: draft.draftId,
    url: draft.url,
    domain: draft.domain,
    brandName: form.brandName?.trim() ?? "",
    primaryKeyword: form.primaryKw?.trim() || insights.keywords?.[0] || "",
    pageType: form.pageType?.trim() ?? "",
    // Numbered sections only ("1." … "10."), matching "10 sections" in the deliverables.
    sectionCount: preview.sections.filter((s) => s.title && /^\s*\d+\.\s/.test(s.title)).length || preview.totalSections,
    wordCount: preview.wordCount,
    source: draft.source,
  };
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ draftId: string }>;
}) {
  const { draftId } = await params;
  const draft = await loadCheckoutDraft(draftId);
  if (!draft) return <ExpiredCard />;

  const backHref = `/generate?url=${encodeURIComponent(draft.url)}`;

  return (
    <div className="shell py-8 sm:py-12">
      <Link
        href={backHref}
        className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-9"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
        Back to preview
      </Link>

      <header className="animate-fade-up mt-5 max-w-2xl sm:mt-6">
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
          Unlock your full prompt
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted-foreground">
          One payment. Your prompt appears on screen the moment you pay, with a permanent link
          you can reopen and download from any time.
        </p>
      </header>

      <div className="mt-8 grid gap-5 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_22.5rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Mobile: compact summary above the form */}
        <CompactSummary draft={draft} />

        <section
          aria-label="Contact details"
          className="card-surface animate-fade-up min-w-0 p-5 sm:p-8 lg:self-start"
          style={{ animationDelay: "80ms" }}
        >
          <CheckoutForm draftId={draft.draftId} url={draft.url} brandName={draft.brandName} />
        </section>

        <aside
          aria-label="Order summary"
          className="animate-fade-up hidden min-w-0 lg:sticky lg:top-24 lg:block lg:self-start"
          style={{ animationDelay: "160ms" }}
        >
          <OrderSummary draft={draft} />
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Order summary                                                       */
/* ------------------------------------------------------------------ */

function SiteIdentity({ draft }: { draft: CheckoutDraft }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <SiteFavicon domain={draft.domain} className="size-10 rounded-xl" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{draft.domain}</p>
        <p className="truncate text-xs text-muted-foreground">
          {draft.brandName || "Your website"}
        </p>
      </div>
    </div>
  );
}

function DeliverablesList({ className = "" }: { className?: string }) {
  return (
    <ul className={`space-y-2 ${className}`}>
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
  );
}

function OrderSummary({ draft }: { draft: CheckoutDraft }) {
  const price = formatPrice();
  const rows = [
    { label: "Keyword", value: draft.primaryKeyword },
    { label: "Page type", value: draft.pageType },
  ].filter((row) => row.value);

  return (
    <div className="card-surface overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-5">
        <SiteIdentity draft={draft} />
        <SourceBadge source={draft.source} />
      </div>

      <Separator />

      <div className="p-5">
        <p className="eyebrow">Order summary</p>
        <div className="mt-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">SEO implementation prompt</p>
            <p className="tabular mt-0.5 font-mono text-[11.5px] text-muted-foreground">
              {draft.sectionCount} sections · {numberFormat.format(draft.wordCount)} words
            </p>
          </div>
          <span className="tabular font-mono text-sm text-foreground">{price}</span>
        </div>
        {rows.length > 0 && (
          <dl className="mt-4 space-y-2 text-[13px]">
            {rows.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
                <dd className="min-w-0 truncate text-right text-foreground">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <Separator />

      <div className="p-5">
        <p className="text-xs font-medium text-foreground">What&rsquo;s included</p>
        <DeliverablesList className="mt-3" />
      </div>

      <div className="flex items-end justify-between gap-4 border-t border-border bg-surface-muted/60 px-5 py-4">
        <div>
          <p className="text-sm font-medium text-foreground">Total</p>
          <p className="mt-0.5 text-xs text-muted-foreground">One-time payment</p>
        </div>
        <span className="tabular font-mono text-2xl font-medium tracking-tight text-foreground">
          {price}
        </span>
      </div>
    </div>
  );
}

function CompactSummary({ draft }: { draft: CheckoutDraft }) {
  const price = formatPrice();
  return (
    <section aria-label="Order summary" className="card-surface animate-fade-up overflow-hidden lg:hidden">
      <div className="flex items-center justify-between gap-4 p-4">
        <SiteIdentity draft={draft} />
        <div className="shrink-0 text-right">
          <p className="tabular font-mono text-lg leading-tight font-medium">{price}</p>
          <p className="text-[11px] text-muted-foreground">One-time payment</p>
        </div>
      </div>
      <details className="group border-t border-border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[13px] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
          <span>
            <span className="text-foreground">SEO implementation prompt</span>
            <span className="tabular font-mono text-[11.5px]">
              {" "}
              · {draft.sectionCount} sections
            </span>
          </span>
          <span className="text-xs group-open:hidden">Details</span>
          <span className="hidden text-xs group-open:inline">Hide</span>
        </summary>
        <DeliverablesList className="px-4 pt-1 pb-4" />
      </details>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Expired / invalid draft                                             */
/* ------------------------------------------------------------------ */

function ExpiredCard() {
  return (
    <div className="shell flex min-h-[60vh] items-center justify-center py-20">
      <div className="card-surface animate-fade-up w-full max-w-md p-8 text-center sm:p-10">
        <span className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground shadow-(--shadow-soft)">
          <Clock className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="mt-6 text-xl font-semibold tracking-tight text-balance sm:text-2xl">
          This preview has expired
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
          Previews are kept for 7 days. Analyze your URL again to get a fresh one.
          Nothing has been charged.
        </p>
        <div className="mt-7 flex justify-center">
          <Link href="/generate" className="btn btn-solid max-sm:min-h-11">
            Back to the generator
          </Link>
        </div>
      </div>
    </div>
  );
}
