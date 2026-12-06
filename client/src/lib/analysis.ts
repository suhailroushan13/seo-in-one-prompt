import type { FormState } from "@/lib/types";

export type AnalysisSource = "ai" | "basic";

export interface SiteInsights {
  /** 1–2 sentence description of the site/page. */
  summary: string;
  /** e.g. ["Next.js", "Vercel", "Tailwind CSS"]. */
  detectedTech: string[];
  /** Competitor domains or names. */
  competitors: string[];
  /** Suggested keyword ideas, primary first. */
  keywords: string[];
  /** Concrete current SEO issues found on the page (max ~8). */
  issues: string[];
}

export interface PreviewSection {
  /** 0-based order. */
  index: number;
  /** Real title (null for the intro). */
  title: string | null;
  locked: boolean;
  /** Real text if !locked; scrambled placeholder text if locked. */
  body: string;
  lines: number;
}

export interface DraftPreview {
  sections: PreviewSection[];
  totalSections: number;
  unlockedSections: number;
  /** Word count of the full prompt. */
  wordCount: number;
}

export interface AnalysisResponse {
  /** "drf_" + 24 hex. */
  draftId: string;
  /** Normalized URL. */
  url: string;
  domain: string;
  source: AnalysisSource;
  form: FormState;
  insights: SiteInsights;
  preview: DraftPreview;
}
