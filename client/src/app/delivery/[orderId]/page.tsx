import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, Check, Clock } from "lucide-react";
import { CopyButton } from "@/components/common/CopyButton";
import { PromptViewer } from "@/components/common/PromptViewer";
import { ResendButton } from "@/components/common/ResendButton";
import { Separator } from "@/components/ui/separator";
import { findOrderById, toDeliveryPayload } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your SEO prompt",
  description: "Download and copy the SEO implementation prompt for your order.",
  robots: { index: false, follow: false },
};

const ORDER_ID_PATTERN = /^ord_[a-f0-9]{16,64}$/;

export default async function DeliveryPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  if (!ORDER_ID_PATTERN.test(orderId)) notFound();

  const document = await findOrderById(orderId);
  if (!document) notFound();

  const order = toDeliveryPayload(document);

  if (order.status !== "paid" || !order.prompt) {
    return (
      <div className="shell flex min-h-[60vh] items-center justify-center py-20">
        <div className="card-surface w-full max-w-md animate-fade-up p-8 text-center sm:p-10">
          <span className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground shadow-[var(--shadow-soft)]">
            <Clock className="size-4" strokeWidth={1.75} aria-hidden />
          </span>
          <h1 className="mt-6 text-xl font-semibold tracking-tight text-balance sm:text-2xl">
            This order is not complete yet
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
            {order.status === "failed"
              ? "The payment did not go through, so nothing was charged. Start again and your draft will still be there."
              : "We have not received confirmation of the payment yet. Refresh in a moment, or start again — nothing is charged twice."}
          </p>
          <div className="mt-7 flex justify-center">
            <Link href="/generate" className="btn btn-solid max-sm:min-h-11">
              Back to the generator
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const paidAt = order.paidAt
    ? new Date(order.paidAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const brand = order.brandName?.trim();

  return (
    <div className="shell py-14 sm:py-20">
      <header className="animate-fade-up">
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface shadow-[var(--shadow-soft)]">
            <Check className="size-4 text-brand" strokeWidth={2} aria-hidden />
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <BadgeCheck className="size-3.5" strokeWidth={2} aria-hidden />
            Payment verified
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="display text-4xl sm:text-5xl">Your prompt is ready.</h1>
            <p className="lede mt-4">
              {brand ? (
                <>
                  The SEO implementation prompt for{" "}
                  <span className="font-medium text-foreground">{brand}</span>. Copy it
                  into your AI editor, or download a copy below.
                </>
              ) : (
                "Your SEO implementation prompt. Copy it into your AI editor, or download a copy below."
              )}
            </p>
          </div>
          <ResendButton orderId={order.orderId} email={order.email} />
        </div>

        <dl
          className="mt-10 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 animate-fade-up"
          style={{ animationDelay: "80ms" }}
        >
          <div className="bg-card px-4 py-3.5 sm:px-5">
            <dt className="eyebrow">Order</dt>
            <dd className="mt-1.5 flex min-w-0 items-center gap-1.5">
              <span className="tabular truncate font-mono text-[13px]">{order.orderId}</span>
              <CopyButton
                value={order.orderId}
                label="Copy order ID"
                copiedLabel="Order ID copied"
                iconOnly
                className="btn btn-ghost size-8 min-h-8 shrink-0 px-0 max-sm:size-11"
              />
            </dd>
          </div>
          <div className="bg-card px-4 py-3.5 sm:px-5">
            <dt className="eyebrow">Paid</dt>
            <dd className="tabular mt-1.5 flex min-h-8 items-center text-sm">
              {paidAt ?? "Confirmed"}
            </dd>
          </div>
          <div className="bg-card px-4 py-3.5 sm:px-5">
            <dt className="eyebrow">Delivered to</dt>
            <dd className="mt-1.5 flex min-h-8 items-center truncate text-sm">
              <span className="truncate">{order.email}</span>
            </dd>
          </div>
        </dl>
      </header>

      <Separator className="my-12" />

      <div className="animate-fade-up" style={{ animationDelay: "160ms" }}>
        <PromptViewer
          prompt={order.prompt}
          brandName={order.brandName ?? undefined}
          fullName={order.name ?? undefined}
          email={order.email}
          orderId={order.orderId}
          generatedAt={order.paidAt ?? undefined}
          filenames={order.filenames}
        />
      </div>

      <div className="mt-16 flex flex-col items-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">Working on another page?</p>
        <Link href="/generate" className="btn btn-outline max-sm:min-h-11">
          Generate another prompt
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
