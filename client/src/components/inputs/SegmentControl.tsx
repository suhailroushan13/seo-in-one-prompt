"use client";

interface SegmentOption {
  value: string;
  label: string;
}

interface SegmentControlProps {
  options: readonly SegmentOption[];
  value: string;
  onChange: (value: string) => void;
  labelledBy?: string;
}

export function SegmentControl({
  options,
  value,
  onChange,
  labelledBy,
}: SegmentControlProps) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-muted p-1 sm:grid-cols-4"
    >
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150 sm:min-h-9 ${
              selected
                ? "bg-card text-foreground shadow-(--shadow-soft) ring-1 ring-border-strong"
                : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
