"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/product";
import { loadUserFromStorage, saveLastOrder, saveUserToStorage } from "@/lib/formStorage";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const STEPS = ["Details", "Payment", "Delivered by email"] as const;

interface CheckoutFormProps {
  draftId: string;
  /** Normalized site URL, remembered with the contact details. */
  url: string;
  brandName: string;
}

/**
 * Contact details, then the hosted checkout. The request body, the saved
 * contact details and the error handling are the same as the old checkout
 * dialog's; the prompt itself never reaches this component.
 */
export function CheckoutForm({ draftId, url, brandName }: CheckoutFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const price = formatPrice();

  // Prefill from the saved contact details (localStorage, so after hydration).
  useEffect(() => {
    const user = loadUserFromStorage();
    setFullName((current) => current || user.fullName);
    setEmail((current) => current || user.email);
  }, []);

  // Coming back from the hosted checkout via the back button restores this
  // page from the bfcache with the spinner still running; reset it.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setSubmitting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const handleSubmit = async () => {
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError("Enter a valid email — this is where your prompt is delivered.");
      emailRef.current?.focus();
      return;
    }
    setEmailError(null);
    setSubmitError(null);
    setSubmitting(true);
    // Name, email, and the site are remembered so the next visit starts filled in.
    saveUserToStorage({ fullName: fullName.trim(), email: trimmedEmail, website: url });

    const brand = brandName.trim();
    try {
      const response = await fetch("/api/checkout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draftId,
          email: trimmedEmail,
          fullName: fullName.trim() || undefined,
          brandName: brand || undefined,
        }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result?.checkoutUrl) {
        setSubmitError(
          typeof result?.error === "string"
            ? result.error
            : "Could not start checkout. Please try again."
        );
        setSubmitting(false);
        return;
      }

      saveLastOrder({
        orderId: result.orderId,
        email: trimmedEmail,
        brandName: brand,
        createdAt: new Date().toISOString(),
      });
      window.location.assign(result.checkoutUrl);
    } catch {
      setSubmitError("Network error. Check your connection and try again.");
      setSubmitting(false);
    }
  };

  const emailDescribedBy = ["checkout-email-hint", emailError ? "checkout-email-error" : null]
    .filter(Boolean)
    .join(" ");

  return (
    <form
      aria-labelledby="checkout-form-title"
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <h2 id="checkout-form-title" className="text-lg font-semibold tracking-[-0.015em]">
        Contact details
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Your prompt unlocks the moment payment clears.
      </p>

      <div className="mt-6 space-y-5">
        <div className="min-w-0">
          <label htmlFor="checkout-name" className="field-label">
            Name
            <span className="text-xs font-normal text-muted-foreground">Optional</span>
          </label>
          <input
            id="checkout-name"
            name="name"
            type="text"
            autoComplete="name"
            className="field-control"
            placeholder="Jane Doe"
            value={fullName}
            disabled={submitting}
            onChange={(event) => setFullName(event.target.value)}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="checkout-email" className="field-label">
            Email
            <span aria-hidden className="text-muted-foreground">
              *
            </span>
            <span className="sr-only">(required)</span>
          </label>
          <input
            ref={emailRef}
            id="checkout-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className="field-control"
            placeholder="jane@company.com"
            value={email}
            disabled={submitting}
            aria-invalid={Boolean(emailError) || undefined}
            aria-describedby={emailDescribedBy}
            onChange={(event) => {
              setEmail(event.target.value);
              if (emailError) setEmailError(null);
            }}
          />
          {emailError ? (
            <p id="checkout-email-error" className="field-error" role="alert">
              {emailError}
            </p>
          ) : null}
          <p id="checkout-email-hint" className={emailError ? "sr-only" : "field-hint"}>
            We&rsquo;ll send your prompt here.
          </p>
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        aria-busy={submitting || undefined}
        className="btn btn-solid btn-lg mt-7 w-full"
      >
        {submitting ? (
          <>
            <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />
            Opening secure checkout…
          </>
        ) : (
          <>Continue to checkout — {price}</>
        )}
      </button>

      {submitError && (
        <p className="field-error mt-3" role="alert">
          {submitError}
        </p>
      )}

      <p className="field-hint mt-3 text-center text-balance">
        <ShieldCheck
          className="mr-1.5 -mt-0.5 inline size-3.5 align-middle text-brand"
          strokeWidth={1.75}
          aria-hidden
        />
        Hosted checkout. Card details never reach our servers.
      </p>

      <ol
        aria-label="Checkout steps"
        className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-x-2.5 border-t border-border pt-5 text-xs text-muted-foreground"
      >
        {STEPS.map((step, index) => {
          const current = index === 0;
          return (
            <li
              key={step}
              aria-current={current ? "step" : undefined}
              className={`flex items-center gap-2.5 ${current ? "text-foreground" : ""}`}
            >
              {index > 0 && (
                <span aria-hidden className="hidden h-px w-4 bg-border-strong sm:block" />
              )}
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className={`tabular flex size-4.5 items-center justify-center rounded-full font-mono text-[10px] ${
                    current
                      ? "bg-foreground text-background"
                      : "border border-border-strong text-muted-foreground"
                  }`}
                >
                  {index + 1}
                </span>
                {step}
              </span>
            </li>
          );
        })}
      </ol>
    </form>
  );
}
