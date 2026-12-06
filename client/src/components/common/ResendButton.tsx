"use client";

import { useState } from "react";
import { Check, Loader2, Mail } from "lucide-react";

type State = "idle" | "sending" | "sent" | "error";

export function ResendButton({
  orderId,
  email,
  className = "btn btn-ghost",
}: {
  orderId: string;
  email: string;
  className?: string;
}) {
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState<string | null>(null);

  const resend = async () => {
    setState("sending");
    setMessage(null);
    try {
      const response = await fetch(`/api/order/${orderId}/resend`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ok) {
        setState("error");
        setMessage(
          typeof data?.error === "string"
            ? data.error
            : "Could not send the email. Try again in a minute."
        );
        return;
      }
      setState("sent");
    } catch {
      setState("error");
      setMessage("Network error. Try again in a minute.");
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={resend}
        disabled={state === "sending" || state === "sent"}
        className={`${className} max-sm:min-h-11 data-[state=sent]:opacity-100`}
        data-state={state}
        aria-live="polite"
      >
        {state === "sending" ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />
        ) : state === "sent" ? (
          <Check className="size-4 text-brand" strokeWidth={1.75} aria-hidden />
        ) : (
          <Mail className="size-4" strokeWidth={1.75} aria-hidden />
        )}
        <span className="truncate">
          {state === "sent" ? `Sent to ${email}` : "Email it to me again"}
        </span>
      </button>
      {message && (
        <p className="field-error mt-2" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
