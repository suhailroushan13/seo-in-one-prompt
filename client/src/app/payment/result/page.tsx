"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Loader2,
  Mail,
  RefreshCcw,
} from "lucide-react";
import { CopyButton } from "@/components/common/CopyButton";
import { PromptViewer } from "@/components/common/PromptViewer";
import { Separator } from "@/components/ui/separator";
import type { DeliveryPayload } from "@/lib/deliveryPayload";
import { clearLastOrder, loadLastOrder } from "@/lib/formStorage";
import { CHECKOUT_URL } from "@/lib/product";

type Phase = "working" | "paid" | "pending" | "failed" | "unmatched";

/** How long to wait for the webhook when the provider gave us no status. */
const POLL_ATTEMPTS = 6;
const POLL_INTERVAL_MS = 2500;

const ICON = { className: "size-4", strokeWidth: 1.75, "aria-hidden": true } as const;

function PaymentResult() {
  const params = useSearchParams();
  const [phase, setPhase] = useState<Phase>("working");
  const [order, setOrder] = useState<DeliveryPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState<boolean | null>(null);
  const started = useRef(false);

  const finish = useCallback((payload: DeliveryPayload) => {
    setOrder(payload);
    setPhase(payload.status === "paid" ? "paid" : "pending");
    if (payload.status === "paid") clearLastOrder();
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const providerStatus = params.get("status");
    const paymentId = params.get("payment_id");
    const reason = params.get("reason");
    const last = loadLastOrder();
    const orderId = params.get("order") ?? last?.orderId ?? null;
    const email = params.get("email") ?? last?.email ?? null;

    let cancelled = false;

    const readOrder = async (id: string): Promise<DeliveryPayload | null> => {
      const response = await fetch(`/api/order/${id}`, { cache: "no-store" });
      if (!response.ok) return null;
      const data = await response.json().catch(() => null);
      return (data?.order as DeliveryPayload) ?? null;
    };

    const complete = async () => {
      const response = await fetch("/api/payment/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderId ?? undefined,
          email: email ?? undefined,
          payment_id: paymentId ?? undefined,
          status: "success",
          brandName: last?.brandName || undefined,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (cancelled) return;

      if (data?.ok && data.order) {
        setEmailSent(Boolean(data.emailSent));
        if (data.emailError) {
          setMessage(
            "Payment confirmed, but the delivery email failed to send. Your prompt is below — use Resend or download it now."
          );
        }
        finish(data.order as DeliveryPayload);
        return;
      }

      setPhase("unmatched");
      setMessage(
        typeof data?.error === "string"
          ? data.error
          : "We could not match this payment to an order."
      );
    };

    const run = async () => {
      if (providerStatus === "failure") {
        setPhase("failed");
        setMessage(reason ?? null);
        if (orderId) {
          await fetch("/api/payment/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId, status: "failed", reason }),
          }).catch(() => undefined);
        }
        return;
      }

      if (orderId) {
        const existing = await readOrder(orderId);
        if (cancelled) return;

        if (existing?.status === "paid") {
          finish(existing);
          return;
        }
        if (providerStatus === "success" || paymentId) {
          await complete();
          return;
        }

        // No outcome reported — wait for the provider's webhook.
        for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
          if (cancelled) return;
          const polled = await readOrder(orderId);
          if (polled?.status === "paid") {
            finish(polled);
            return;
          }
          if (polled?.status === "failed") {
            setPhase("failed");
            return;
          }
        }
        setOrder(existing);
        setPhase("pending");
        return;
      }

      if (paymentId || email) {
        await complete();
        return;
      }

      setPhase("unmatched");
      setMessage("This link is missing its order reference.");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [params, finish]);

  if (phase === "working") {
    return (
      <StatusShell
        tone="neutral"
        icon={<Loader2 {...ICON} className="size-4 animate-spin" />}
        title="Confirming your payment"
        body="This takes a few seconds. Keep this tab open."
      />
    );
  }

  if (phase === "failed") {
    return (
      <StatusShell
        tone="danger"
        icon={<AlertTriangle {...ICON} />}
        title="Payment was not completed"
        body={
          message
            ? `Your card was not charged. ${message}`
            : "Your card was not charged. Your prompt is still saved in this browser, so you can try again without re-entering anything."
        }
      >
        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <a href={CHECKOUT_URL} className="btn btn-solid max-sm:min-h-11">
            Try payment again
          </a>
          <Link href="/generate" className="btn btn-outline max-sm:min-h-11">
            Back to my prompt
          </Link>
        </div>
      </StatusShell>
    );
  }

  if (phase === "unmatched") {
    return (
      <StatusShell
        tone="danger"
        icon={<AlertTriangle {...ICON} />}
        title="We could not find your order"
        body={
          message ??
          "If you were charged, email us your payment ID and we will deliver your prompt straight away."
        }
      >
        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <a href="mailto:support@seopromptai.com" className="btn btn-solid max-sm:min-h-11">
            <Mail {...ICON} />
            Contact support
          </a>
          <Link href="/generate" className="btn btn-outline max-sm:min-h-11">
            Back to the generator
          </Link>
        </div>
      </StatusShell>
    );
  }

  if (phase === "pending") {
    return (
      <StatusShell
        tone="neutral"
        icon={<Loader2 {...ICON} className="size-4 animate-spin" />}
        title="Payment is still processing"
        body="Your bank has not confirmed the charge yet. As soon as it does we email your prompt — you can safely close this tab."
      >
        {order && (
          <p className="mt-6 inline-flex items-center gap-2 rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs text-muted-foreground">
            Order reference
            <span className="tabular font-mono text-foreground">{order.orderId}</span>
          </p>
        )}
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-outline max-sm:min-h-11"
          >
            <RefreshCcw {...ICON} />
            Check again
          </button>
        </div>
      </StatusShell>
    );
  }

  if (!order?.prompt) return null;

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
        <div className="mt-6 max-w-2xl">
          <h1 className="display text-4xl sm:text-5xl">Your prompt is ready.</h1>
          <p className="lede mt-4">
            {emailSent === false
              ? "Copy it below, or download a PDF or Markdown copy."
              : `Copy it below — a copy is also on its way to ${order.email}.`}
          </p>
          {message && (
            <p className="field-error mt-4" role="alert">
              <AlertTriangle {...ICON} className="size-3.5 shrink-0" />
              {message}
            </p>
          )}
        </div>

        <div
          className="mt-8 flex max-w-2xl animate-fade-up flex-col gap-2 rounded-xl border border-border bg-surface-muted p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          style={{ animationDelay: "80ms" }}
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">Your prompt link</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Save it. It reopens your prompt any time.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/delivery/${order.orderId}`}
              className="btn btn-outline max-sm:min-h-11"
            >
              Open prompt
              <ArrowUpRight {...ICON} />
            </Link>
            <CopyButton
              value={`${window.location.origin}/delivery/${order.orderId}`}
              label="Copy link"
              copiedLabel="Link copied"
              className="btn btn-outline max-sm:min-h-11"
            />
          </div>
        </div>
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
          <ArrowRight {...ICON} />
        </Link>
      </div>
    </div>
  );
}

function StatusShell({
  tone,
  icon,
  title,
  body,
  children,
}: {
  tone: "neutral" | "danger";
  icon: React.ReactNode;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="shell flex min-h-[60vh] items-center justify-center py-20">
      <div
        className="card-surface w-full max-w-md animate-fade-up p-8 text-center sm:p-10"
        role={tone === "danger" ? "alert" : "status"}
      >
        <span
          className={`mx-auto flex size-10 items-center justify-center rounded-lg border bg-surface shadow-[var(--shadow-soft)] ${
            tone === "danger"
              ? "border-destructive/30 text-destructive"
              : "border-border text-muted-foreground"
          }`}
        >
          {icon}
        </span>
        <h1 className="mt-6 text-xl font-semibold tracking-tight text-balance sm:text-2xl">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-pretty text-muted-foreground">{body}</p>
        {children}
      </div>
    </div>
  );
}

export default function PaymentResultPage() {
  return (
    <Suspense
      fallback={
        <StatusShell
          tone="neutral"
          icon={<Loader2 {...ICON} className="size-4 animate-spin" />}
          title="Loading your receipt"
          body="One moment."
        />
      }
    >
      <PaymentResult />
    </Suspense>
  );
}
