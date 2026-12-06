import type { FormState } from "@/lib/types";
import type { AnalysisResponse } from "@/lib/analysis";

/* ------------------------------------------------------------------ */
/* URL input                                                           */
/* ------------------------------------------------------------------ */

export interface ParsedSiteUrl {
  /** What we send to the API: always has a scheme. */
  url: string;
  /** Bare host without `www.`, for display. */
  domain: string;
}

/**
 * Light client-side check before we spend a request: accepts `example.com`,
 * `www.example.com/page`, or a full http(s) URL. The server re-validates.
 */
export function parseSiteUrl(raw: string): ParsedSiteUrl | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(hasScheme ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.toLowerCase();
    if (!host || host.length > 253) return null;
    const isLocal = host === "localhost" || host.endsWith(".localhost");
    if (!isLocal) {
      const parts = host.split(".");
      if (parts.length < 2 || parts.some((part) => !part.length)) return null;
      if (parts[parts.length - 1].length < 2 || !/^[a-z0-9.-]+$/.test(host)) return null;
    }
    return { url: parsed.toString(), domain: host.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

export function faviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

export class AnalysisRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "AnalysisRequestError";
    this.status = status;
  }
}

function isAnalysisResponse(value: unknown): value is AnalysisResponse {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<AnalysisResponse>;
  return (
    typeof data.draftId === "string" &&
    typeof data.domain === "string" &&
    Boolean(data.form) &&
    Boolean(data.insights) &&
    Array.isArray(data.preview?.sections)
  );
}

function fallbackMessage(status: number, retryAfter: string | null): string {
  if (status === 429) {
    const seconds = Number(retryAfter);
    return Number.isFinite(seconds) && seconds > 0
      ? `Too many requests. Try again in ${Math.ceil(seconds)}s.`
      : "Too many requests. Try again in a minute.";
  }
  if (status === 400) return "That doesn't look like a valid website address.";
  if (status === 404) return "This preview has expired. Analyze the URL again.";
  if (status === 422) return "We couldn't read that page. Check the URL is public and try again.";
  return "Something went wrong on our side. Please try again.";
}

async function request(
  input: string,
  init: RequestInit
): Promise<AnalysisResponse> {
  const response = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : null;
    let message = error ?? fallbackMessage(response.status, response.headers.get("Retry-After"));
    if (error && response.status === 429) {
      const seconds = Number(response.headers.get("Retry-After"));
      if (Number.isFinite(seconds) && seconds > 0 && !/\d/.test(error)) {
        message = `${error} Try again in ${Math.ceil(seconds)}s.`;
      }
    }
    throw new AnalysisRequestError(message, response.status);
  }
  if (!isAnalysisResponse(data)) {
    throw new AnalysisRequestError("The analysis came back incomplete. Please try again.", 500);
  }
  return data;
}

export function analyzeUrl(url: string, signal?: AbortSignal): Promise<AnalysisResponse> {
  return request("/api/analyze", {
    method: "POST",
    body: JSON.stringify({ url }),
    signal,
  });
}

export function updateDraft(
  draftId: string,
  form: FormState,
  signal?: AbortSignal
): Promise<AnalysisResponse> {
  return request(`/api/analyze/${encodeURIComponent(draftId)}`, {
    method: "PUT",
    body: JSON.stringify({ form }),
    signal,
  });
}

/* ------------------------------------------------------------------ */
/* Session persistence — a refresh keeps the preview                   */
/* ------------------------------------------------------------------ */

const ANALYSIS_SESSION_KEY = "seo-prompt-analysis";

export function loadStoredAnalysis(): AnalysisResponse | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(ANALYSIS_SESSION_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isAnalysisResponse(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredAnalysis(data: AnalysisResponse): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(ANALYSIS_SESSION_KEY, JSON.stringify(data));
  } catch {
    // Quota / private mode: the preview still works, it just won't survive a refresh.
  }
}

export function clearStoredAnalysis(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(ANALYSIS_SESSION_KEY);
  } catch {
    // ignore
  }
}

/** Splits the wizard's comma-separated fields into clean lists. */
export function splitList(value: string | undefined | null): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
