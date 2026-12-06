import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  /** Use for composite controls (radio groups) where no single input owns the label. */
  asGroup?: boolean;
  children: ReactNode;
}

function RequiredMark() {
  return (
    <>
      <span aria-hidden className="text-muted-foreground">
        *
      </span>
      <span className="sr-only">(required)</span>
    </>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  required = false,
  asGroup = false,
  children,
}: FieldProps) {
  return (
    <div className="min-w-0">
      {asGroup ? (
        <span id={`${id}-label`} className="field-label">
          {label}
          {required && <RequiredMark />}
        </span>
      ) : (
        <label htmlFor={id} className="field-label">
          {label}
          {required && <RequiredMark />}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="field-error" role="alert">
          <CircleAlert className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The id a control should point `aria-describedby` at. The error replaces the
 * hint when present, mirroring what `Field` renders.
 */
export function describedById(
  id: string,
  hasError: boolean,
  hasHint = true
): string | undefined {
  if (hasError) return `${id}-error`;
  if (hasHint) return `${id}-hint`;
  return undefined;
}
