import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { fetchSite, normalizeUrl, SiteFetchError } from "@/lib/siteFetch";
import { analyzeSite } from "@/lib/siteAnalyzer";
import { createDraft, findCachedAiAnalysis, hashIp, toAnalysisResponse } from "@/lib/drafts";
import { getDefaultFormState } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const tooMany = (retryAfterSeconds: number, message: string) =>
  NextResponse.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );

/**
 * URL-first analysis: fetch the page, infer the brief (AI or heuristics),
 * build the prompt server-side and store it as a draft. Returns a preview only.
 */
export async function POST(request: NextRequest) {
  const perMinute = rateLimit(clientKey(request, "analyze-min"), { limit: 6, windowMs: 60_000 });
  if (!perMinute.allowed) {
    return tooMany(perMinute.retryAfterSeconds, "Too many analyses. Please wait a moment and try again.");
  }
  const perDay = rateLimit(clientKey(request, "analyze-day"), { limit: 30, windowMs: 24 * 60 * 60_000 });
  if (!perDay.allowed) {
    return tooMany(perDay.retryAfterSeconds, "Daily analysis limit reached. Please try again tomorrow.");
  }

  const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
  const rawUrl = typeof body?.url === "string" ? body.url : "";

  let requestedUrl: string;
  try {
    requestedUrl = normalizeUrl(rawUrl).toString();
  } catch (err) {
    const message = err instanceof SiteFetchError ? err.message : "That doesn't look like a valid URL.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const ipHash = hashIp(request);

    // Reuse a fresh AI analysis of the same URL (no new fetch / AI call).
    const cached = await findCachedAiAnalysis(requestedUrl);
    if (cached) {
      const draft = await createDraft({
        url: cached.url,
        requestedUrl,
        domain: cached.domain,
        source: "ai",
        form: { ...getDefaultFormState(), ...cached.analyzedForm },
        insights: cached.insights,
        ipHash,
      });
      return NextResponse.json(toAnalysisResponse(draft), { headers: { "Cache-Control": "no-store" } });
    }

    const site = await fetchSite(requestedUrl);
    const analysis = await analyzeSite(site);
    const draft = await createDraft({
      url: site.url,
      requestedUrl,
      domain: site.domain,
      source: analysis.source,
      form: analysis.form,
      insights: analysis.insights,
      ipHash,
    });
    return NextResponse.json(toAnalysisResponse(draft), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof SiteFetchError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[analyze] Failed:", err);
    return NextResponse.json(
      { error: "Something went wrong analyzing that site. Please try again." },
      { status: 500 }
    );
  }
}
