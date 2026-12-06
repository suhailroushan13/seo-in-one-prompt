"use client";

import { useEffect, useId, useState, type Ref } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, Globe, Loader2 } from "lucide-react";
import { formatPrice } from "@/lib/product";
import { faviconUrl, parseSiteUrl, type ParsedSiteUrl } from "@/components/generate/analysisClient";

interface UrlFormProps {
  /** `hero` is the large homepage control; `compact` sits inside the generator. */
  variant?: "hero" | "compact";
  /**
   * Called with a validated URL. When omitted (the homepage), the form navigates
   * to `/generate?url=…` and the generator starts the analysis itself.
   */
  onAnalyze?: (site: ParsedSiteUrl, raw: string) => void;
  defaultValue?: string;
  /** Shows the spinner and blocks resubmits. */
  busy?: boolean;
  id?: string;
  inputRef?: Ref<HTMLInputElement>;
  autoFocus?: boolean;
  className?: string;
}

const INVALID_MESSAGE = "Enter a website address like yourwebsite.com";

export function UrlForm({
  variant = "compact",
  onAnalyze,
  defaultValue = "",
  busy = false,
  id,
  inputRef,
  autoFocus,
  className = "",
}: UrlFormProps) {
  const router = useRouter();
  const generatedId = useId();
  const inputId = id ?? `site-url-${generatedId}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  const isHero = variant === "hero";
  const pending = busy || navigating;

  // Live favicon of the typed site, debounced so we don't fetch per keystroke.
  const [iconDomain, setIconDomain] = useState<string | null>(
    () => parseSiteUrl(defaultValue.trim())?.domain ?? null
  );
  const [iconFailed, setIconFailed] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIconDomain(parseSiteUrl(value.trim())?.domain ?? null);
    }, 350);
    return () => clearTimeout(timer);
  }, [value]);
  const showFavicon = Boolean(iconDomain) && iconFailed !== iconDomain;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const raw = value.trim();
    const site = parseSiteUrl(raw);
    if (!site) {
      setError(raw ? INVALID_MESSAGE : "Paste your website address to start.");
      document.getElementById(inputId)?.focus();
      return;
    }
    setError(null);
    if (onAnalyze) {
      onAnalyze(site, raw);
      return;
    }
    setNavigating(true);
    router.push(`/generate?url=${encodeURIComponent(raw)}`);
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={`w-full ${isHero ? "max-w-xl" : ""} ${className}`}
      aria-label="Analyze your website"
    >
      <label htmlFor={inputId} className="sr-only">
        Your website URL
      </label>
      <div
        className={`flex items-center gap-1.5 rounded-xl border bg-surface shadow-(--shadow-soft) transition-[border-color,box-shadow] dark:bg-input/35 ${
          isHero ? "p-1.5 sm:rounded-2xl sm:shadow-(--shadow-lift)" : "p-1"
        } ${
          error
            ? "border-destructive focus-within:ring-3 focus-within:ring-destructive/20"
            : "border-input hover:border-border-strong focus-within:border-foreground/40 focus-within:ring-3 focus-within:ring-foreground/8"
        }`}
      >
        <span
          aria-hidden
          className={`flex shrink-0 items-center justify-center ${isHero ? "ml-2.5 size-[18px]" : "ml-2 size-4"}`}
        >
          {showFavicon && iconDomain ? (
            // Small remote icon; next/image would need a remote pattern for no gain.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={iconDomain}
              src={faviconUrl(iconDomain)}
              alt=""
              width={18}
              height={18}
              referrerPolicy="no-referrer"
              className="size-full animate-in rounded-[3px] object-contain fade-in-0 duration-200"
              onError={() => setIconFailed(iconDomain)}
            />
          ) : (
            <Globe strokeWidth={1.75} className="size-full text-muted-foreground" />
          )}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          name="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          autoFocus={autoFocus}
          placeholder="yourwebsite.com"
          value={value}
          disabled={pending && !onAnalyze}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : hintId}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(null);
          }}
          className={`w-full min-w-0 flex-1 bg-transparent px-1.5 outline-none placeholder:text-muted-foreground/70 ${
            isHero ? "h-11 text-base sm:h-12 sm:text-[17px]" : "h-10 text-[15px]"
          }`}
        />
        <button
          type="submit"
          disabled={pending}
          className={`btn btn-solid shrink-0 ${
            isHero ? "h-11 min-h-11 rounded-lg px-4 sm:h-12 sm:rounded-xl sm:px-5" : "h-10 min-h-10 px-3.5 max-sm:min-h-11"
          }`}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />
          ) : null}
          <span>{pending ? "Analyzing" : "Analyze"}</span>
          {!pending && (
            <ArrowRight className="size-4 max-[380px]:hidden" strokeWidth={1.75} aria-hidden />
          )}
        </button>
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className={`field-error mt-2.5 ${isHero ? "justify-center" : ""}`}
        >
          <CircleAlert className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      ) : (
        <p
          id={hintId}
          className={`tabular mt-3 font-mono text-xs text-muted-foreground ${
            isHero ? "text-center" : ""
          }`}
        >
          Free preview · {formatPrice()} to unlock
        </p>
      )}
    </form>
  );
}
