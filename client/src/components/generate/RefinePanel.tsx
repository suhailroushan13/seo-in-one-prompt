"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StepWizard } from "@/components/wizard/StepWizard";
import { AnalysisRequestError, updateDraft } from "@/components/generate/analysisClient";
import type { AnalysisResponse } from "@/lib/analysis";
import type { FormState } from "@/lib/types";
import { getDefaultFormState } from "@/lib/types";

interface RefinePanelProps {
  data: AnalysisResponse;
  onUpdated: (next: AnalysisResponse) => void;
  onClose: () => void;
}

/**
 * The optional "Refine details" step: the original four-step wizard, prefilled
 * with what the analysis inferred. Saving rebuilds the prompt server-side and
 * swaps in a fresh preview — the full prompt never reaches the browser.
 */
export function RefinePanel({ data, onUpdated, onClose }: RefinePanelProps) {
  const [form, setForm] = useState<FormState>(() => ({
    ...getDefaultFormState(),
    ...data.form,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const update = useCallback(
    <K extends keyof FormState>(key: K, value: FormState[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      setError(null);
    },
    []
  );

  const handleSubmit = async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setSubmitting(true);
    setError(null);
    try {
      const next = await updateDraft(data.draftId, form, controller.signal);
      if (controller.signal.aborted) return;
      setSubmitting(false);
      onUpdated(next);
    } catch (err) {
      if (controller.signal.aborted) return;
      setSubmitting(false);
      setError(
        err instanceof AnalysisRequestError
          ? err.message
          : "Network error. Check your connection and try again."
      );
    }
  };

  return (
    <div id="refine-panel" className="animate-fade-up">
      <p className="mb-3 px-1 text-[13px] leading-relaxed text-pretty text-muted-foreground">
        We filled these in from your page. Adjust anything that&rsquo;s off — only brand,
        domain, and a primary keyword are required.
      </p>
      <StepWizard
        form={form}
        update={update}
        onGenerate={handleSubmit}
        submitLabel="Update preview"
        submitting={submitting}
        submitError={error}
        onCancel={onClose}
      />
    </div>
  );
}
