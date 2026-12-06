import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { DRAFT_ID_PATTERN, findDraft, toAnalysisResponse, updateDraftForm } from "@/lib/drafts";
import { coerceOption, SELECT_OPTIONS } from "@/lib/siteAnalyzer";
import { getDefaultFormState, type FormState } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DEFAULT_MAX_LENGTH = 300;
const MAX_LENGTHS: Partial<Record<keyof FormState, number>> = {
  projectDesc: 1_500,
  secondaryKw: 1_000,
  audience: 600,
  competitors: 1_000,
  robotsRules: 600,
  extraNotes: 4_000,
  domainName: 500,
  ogImage: 1_000,
};

type ValidationResult = { ok: true; form: FormState } | { ok: false; error: string };

/**
 * Merges the submitted form over the draft's current form. Every field must be
 * a string within its length cap; select fields are coerced onto valid options.
 */
function validateForm(input: unknown, current: FormState): ValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Missing form." };
  }
  const submitted = input as Record<string, unknown>;
  const form: FormState = { ...getDefaultFormState(), ...current };

  for (const key of Object.keys(getDefaultFormState()) as (keyof FormState)[]) {
    if (!(key in submitted) || submitted[key] === undefined || submitted[key] === null) continue;
    const value = submitted[key];
    if (typeof value !== "string") {
      return { ok: false, error: `Field "${key}" must be text.` };
    }
    const max = MAX_LENGTHS[key] ?? DEFAULT_MAX_LENGTH;
    if (value.length > max) {
      return { ok: false, error: `Field "${key}" is too long (max ${max} characters).` };
    }
    const options = SELECT_OPTIONS[key];
    form[key] = options ? coerceOption(value, options, form[key]) : value;
  }
  return { ok: true, form };
}

/** Refine: rebuild the draft's prompt from an edited form (no AI call). */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  const limit = rateLimit(clientKey(request, "analyze-put"), { limit: 30, windowMs: 60_000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many updates. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const { draftId } = await params;
    if (!DRAFT_ID_PATTERN.test(draftId ?? "")) {
      return NextResponse.json({ error: "Draft not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) as { form?: unknown } | null;
    if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

    const draft = await findDraft(draftId);
    if (!draft) {
      return NextResponse.json(
        { error: "This draft has expired. Analyze your URL again." },
        { status: 404 }
      );
    }

    const result = validateForm(body.form, draft.form);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    const updated = await updateDraftForm(draft, result.form);
    return NextResponse.json(toAnalysisResponse(updated), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[analyze/put] Failed:", err);
    return NextResponse.json({ error: "Could not update the draft. Please try again." }, { status: 500 });
  }
}
