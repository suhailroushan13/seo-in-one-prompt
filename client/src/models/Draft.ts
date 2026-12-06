import mongoose, { Schema, Document, Model } from "mongoose";
import type { FormState } from "@/lib/types";
import type { AnalysisSource, SiteInsights } from "@/lib/analysis";

/** Drafts (URL analyses awaiting payment) expire 7 days after creation. */
const TTL_SECONDS = 60 * 60 * 24 * 7;

export interface IDraft {
  draftId: string;
  /** Final page URL after redirects. */
  url: string;
  /** Normalized URL as requested — the analysis cache key. */
  requestedUrl: string;
  domain: string;
  source: AnalysisSource;
  /** Current form; Refine (PUT) overwrites it. */
  form: FormState;
  /**
   * The analysis output exactly as inferred at creation. Never changed by
   * Refine, so it is the only thing the per-URL analysis cache may reuse.
   */
  analyzedForm?: FormState;
  insights: SiteInsights;
  /** Full prompt. Never sent to the browser before payment. */
  prompt: string;
  ipHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDraftDocument extends IDraft, Document {}

const schema = new Schema<IDraftDocument>(
  {
    draftId: { type: String, required: true, unique: true, trim: true },
    url: { type: String, required: true },
    requestedUrl: { type: String, required: true },
    domain: { type: String, required: true, lowercase: true, trim: true },
    source: { type: String, enum: ["ai", "basic"], required: true },
    form: { type: Schema.Types.Mixed, required: true },
    analyzedForm: { type: Schema.Types.Mixed, immutable: true },
    insights: { type: Schema.Types.Mixed, required: true },
    prompt: { type: String, required: true },
    ipHash: { type: String },
  },
  { timestamps: true, minimize: false }
);

schema.index({ requestedUrl: 1, source: 1, createdAt: -1 });
schema.index({ createdAt: 1 }, { expireAfterSeconds: TTL_SECONDS });

// Dev HMR keeps compiled models on the mongoose singleton; recompile when the
// cached one predates a schema change, or new fields are silently dropped.
const cachedModel = mongoose.models?.Draft as Model<IDraftDocument> | undefined;
if (cachedModel && !cachedModel.schema.path("analyzedForm")) mongoose.deleteModel("Draft");

export const Draft: Model<IDraftDocument> =
  (mongoose.models?.Draft as Model<IDraftDocument>) ??
  mongoose.model<IDraftDocument>("Draft", schema);
