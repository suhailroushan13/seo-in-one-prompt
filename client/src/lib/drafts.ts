import { createHash, randomBytes } from "node:crypto";
import { connectDB } from "./db";
import { Draft, type IDraftDocument } from "@/models/Draft";
import { buildPrompt } from "./promptBuilder";
import { buildPreview } from "./preview";
import type { AnalysisResponse, AnalysisSource, SiteInsights } from "./analysis";
import type { FormState } from "./types";

const AI_CACHE_MS = 24 * 60 * 60 * 1000;
export const DRAFT_ID_PATTERN = /^drf_[a-f0-9]{24}$/;

export function newDraftId(): string {
  return `drf_${randomBytes(12).toString("hex")}`;
}

export function hashIp(request: Request): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "";
  if (!ip) return undefined;
  const salt = process.env.IP_HASH_SALT ?? "seo-prompt-drafts";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

/** Prompt for a draft: the form plus the live-site audit context. */
export function promptForDraft(form: FormState, insights: SiteInsights, url: string): string {
  return buildPrompt(form, { url, insights });
}

type CachedAnalysis = Pick<IDraftDocument, "url" | "domain" | "insights"> & { analyzedForm: FormState };

/**
 * A recent AI analysis of the same URL, reused instead of a new AI call.
 * Only the immutable `analyzedForm` is reused, never `form`: Refine edits are
 * private to the draft that made them. Drafts created before `analyzedForm`
 * existed are skipped (their `form` may carry another user's edits).
 */
export async function findCachedAiAnalysis(requestedUrl: string): Promise<CachedAnalysis | null> {
  await connectDB();
  return Draft.findOne(
    {
      requestedUrl,
      source: "ai",
      analyzedForm: { $type: "object" },
      createdAt: { $gte: new Date(Date.now() - AI_CACHE_MS) },
    },
    { url: 1, domain: 1, analyzedForm: 1, insights: 1 }
  )
    .sort({ createdAt: -1 })
    .lean<CachedAnalysis>();
}

export async function createDraft(input: {
  url: string;
  requestedUrl: string;
  domain: string;
  source: AnalysisSource;
  form: FormState;
  insights: SiteInsights;
  ipHash?: string;
}): Promise<IDraftDocument> {
  await connectDB();
  return Draft.create({
    draftId: newDraftId(),
    ...input,
    analyzedForm: input.form,
    prompt: promptForDraft(input.form, input.insights, input.url),
  });
}

export async function findDraft(draftId: string): Promise<IDraftDocument | null> {
  if (!DRAFT_ID_PATTERN.test(draftId ?? "")) return null;
  await connectDB();
  return Draft.findOne({ draftId });
}

/** Rebuilds the prompt from a new form; insights and source are kept. */
export async function updateDraftForm(draft: IDraftDocument, form: FormState): Promise<IDraftDocument> {
  draft.form = form;
  draft.prompt = promptForDraft(form, draft.insights, draft.url);
  draft.markModified("form");
  await draft.save();
  return draft;
}

/** Browser-safe response: preview only, never the full prompt. */
export function toAnalysisResponse(draft: IDraftDocument): AnalysisResponse {
  return {
    draftId: draft.draftId,
    url: draft.url,
    domain: draft.domain,
    source: draft.source,
    form: draft.form,
    insights: draft.insights,
    preview: buildPreview(draft.prompt),
  };
}
