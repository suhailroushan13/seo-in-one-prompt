"use client";

import { useMemo, useState } from "react";
import { Download, FileDown, FileText, Loader2 } from "lucide-react";
import { CopyButton } from "@/components/common/CopyButton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildMarkdown, buildPlainText, promptFilename } from "@/lib/delivery";
import { parsePromptSections, shortSectionLabel } from "@/lib/promptSections";

export interface PromptViewerProps {
  prompt: string;
  brandName?: string;
  fullName?: string;
  email?: string;
  orderId?: string;
  generatedAt?: string;
  /** Server-provided filenames; falls back to deriving them from the brand name. */
  filenames?: { pdf: string; md: string; txt: string };
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Mono numeral for a section: its own "N." prefix when present, else its position. */
function sectionNumeral(title: string | null, position: number): string {
  if (!title) return "00";
  const match = title.match(/^\s*(\d+)\./);
  return pad(match ? Number(match[1]) : position);
}

const ICON = { className: "size-4", strokeWidth: 1.75, "aria-hidden": true } as const;

/** A single framed code document: filename bar on top, scrollable body below. */
function CodePanel({ filename, value }: { filename: string; value: string }) {
  return (
    <div className="bezel">
      <div className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="flex gap-1">
              <span className="size-2 rounded-full bg-border-strong" />
              <span className="size-2 rounded-full bg-border-strong" />
              <span className="size-2 rounded-full bg-border-strong" />
            </span>
            <span className="truncate font-mono text-xs text-muted-foreground">{filename}</span>
          </div>
          <CopyButton
            value={value}
            label="Copy"
            copiedLabel="Copied"
            className="btn btn-ghost h-8 min-h-8 px-2.5 text-xs max-sm:min-h-11"
          />
        </div>
        <pre className="prompt-scroll max-h-[70vh] overflow-y-auto px-4 py-4 text-[13px] leading-relaxed sm:px-5">
          {value}
        </pre>
      </div>
    </div>
  );
}

export function PromptViewer({
  prompt,
  brandName,
  fullName,
  email,
  orderId,
  generatedAt,
  filenames,
}: PromptViewerProps) {
  const [pdfState, setPdfState] = useState<"idle" | "loading" | "error">("idle");

  const sections = useMemo(() => parsePromptSections(prompt), [prompt]);
  const meta = useMemo(
    () => ({ brandName, fullName, email, orderId, generatedAt }),
    [brandName, fullName, email, orderId, generatedAt]
  );

  const names = filenames ?? {
    pdf: promptFilename(brandName, "pdf"),
    md: promptFilename(brandName, "md"),
    txt: promptFilename(brandName, "txt"),
  };

  const wordCount = useMemo(
    () => prompt.trim().split(/\s+/).filter(Boolean).length,
    [prompt]
  );

  const downloadMarkdown = () => {
    saveBlob(
      new Blob([buildMarkdown(prompt, meta)], { type: "text/markdown;charset=utf-8" }),
      names.md
    );
  };

  const downloadText = () => {
    saveBlob(
      new Blob([buildPlainText(prompt, meta)], { type: "text/plain;charset=utf-8" }),
      names.txt
    );
  };

  const downloadPdf = async () => {
    setPdfState("loading");
    try {
      const response = await fetch("/api/report/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          orderId ? { orderId } : { prompt, brandName, fullName, email }
        ),
      });
      if (!response.ok) throw new Error(`PDF request failed (${response.status})`);
      saveBlob(await response.blob(), names.pdf);
      setPdfState("idle");
    } catch {
      setPdfState("error");
    }
  };

  const titledSections = sections.filter((section) => section.title);
  const numerals = sections.map((section) =>
    sectionNumeral(section.title, titledSections.indexOf(section) + 1)
  );

  return (
    <div className="space-y-6">
      {/* Action bar */}
      <div className="card-surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <p className="eyebrow">Your prompt</p>
          <p className="tabular mt-1.5 font-mono text-xs text-muted-foreground">
            {sections.length} sections <span aria-hidden>·</span>{" "}
            {wordCount.toLocaleString()} words
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={downloadPdf}
            disabled={pdfState === "loading"}
            className="btn btn-outline max-sm:min-h-11"
          >
            {pdfState === "loading" ? (
              <Loader2 {...ICON} className="size-4 animate-spin" />
            ) : (
              <FileDown {...ICON} />
            )}
            {pdfState === "loading" ? "Preparing…" : "PDF"}
          </button>
          <button
            type="button"
            onClick={downloadMarkdown}
            className="btn btn-outline max-sm:min-h-11"
          >
            <FileText {...ICON} />
            Markdown
          </button>
          <button
            type="button"
            onClick={downloadText}
            className="btn btn-outline max-sm:min-h-11"
          >
            <Download {...ICON} />
            Plain text
          </button>
          <CopyButton
            value={prompt}
            label="Copy prompt"
            copiedLabel="Copied"
            className="btn btn-solid max-sm:min-h-11"
          />
        </div>
      </div>

      {pdfState === "error" && (
        <p className="field-error" role="alert">
          PDF could not be generated. Use Markdown or plain text, or try again.
        </p>
      )}

      <Tabs defaultValue="sections" className="gap-5">
        <TabsList
          aria-label="Prompt view"
          className="group-data-horizontal/tabs:h-10 max-sm:w-full"
        >
          <TabsTrigger value="sections" className="px-3">
            Sections
          </TabsTrigger>
          <TabsTrigger value="markdown" className="px-3">
            Markdown
          </TabsTrigger>
          <TabsTrigger value="text" className="px-3">
            Plain text
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sections">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
            {titledSections.length > 1 && (
              <nav
                aria-label="Prompt sections"
                className="hidden lg:sticky lg:top-24 lg:block lg:self-start"
              >
                <p className="eyebrow">Sections</p>
                <ol className="mt-4 space-y-0.5 border-l border-border">
                  {sections.map((section, index) =>
                    section.title ? (
                      <li key={`${section.title}-${index}`}>
                        <a
                          href={`#section-${index}`}
                          className="-ml-px flex items-baseline gap-2.5 border-l border-transparent py-1.5 pr-2 pl-3.5 text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                        >
                          <span className="tabular font-mono text-[11px] text-muted-foreground/70">
                            {numerals[index]}
                          </span>
                          <span className="truncate">{shortSectionLabel(section.title)}</span>
                        </a>
                      </li>
                    ) : null
                  )}
                </ol>
              </nav>
            )}

            <div
              className={`bezel min-w-0 ${titledSections.length > 1 ? "" : "lg:col-span-2"}`}
            >
              <div className="divide-y divide-border overflow-hidden">
                {sections.map((section, index) => (
                  <section
                    key={`${section.title ?? "intro"}-${index}`}
                    id={`section-${index}`}
                    aria-labelledby={`section-${index}-title`}
                    className="scroll-mt-24"
                  >
                    <header className="flex items-center justify-between gap-3 bg-surface-muted/60 px-4 py-2.5 sm:px-5">
                      <h3
                        id={`section-${index}-title`}
                        className="flex min-w-0 items-baseline gap-3 text-sm font-medium tracking-tight"
                      >
                        <span className="tabular font-mono text-[11px] text-muted-foreground">
                          {numerals[index]}
                        </span>
                        <span className="truncate">
                          {section.title ? shortSectionLabel(section.title) : "Overview"}
                        </span>
                      </h3>
                      <CopyButton
                        value={section.body}
                        label="Copy"
                        copiedLabel="Copied"
                        className="btn btn-ghost h-8 min-h-8 px-2.5 text-xs max-sm:min-h-11"
                      />
                    </header>
                    <pre className="prompt-scroll px-4 py-4 text-[13px] leading-relaxed sm:px-5">
                      {section.body}
                    </pre>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="markdown">
          <CodePanel filename={names.md} value={buildMarkdown(prompt, meta)} />
        </TabsContent>

        <TabsContent value="text">
          <CodePanel filename={names.txt} value={buildPlainText(prompt, meta)} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
