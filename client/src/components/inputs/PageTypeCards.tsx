"use client";

import {
  BookOpen,
  Check,
  FileText,
  LayoutDashboard,
  Rocket,
  ShoppingCart,
  User,
} from "lucide-react";
import type { PAGE_TYPE_OPTIONS } from "@/lib/types";

type PageTypeOption = (typeof PAGE_TYPE_OPTIONS)[number];

const iconMap: Record<
  string,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  Rocket,
  FileText,
  User,
  ShoppingCart,
  LayoutDashboard,
  BookOpen,
};

interface PageTypeCardsProps {
  options: readonly PageTypeOption[];
  value: string;
  onChange: (value: string) => void;
  labelledBy?: string;
}

export function PageTypeCards({
  options,
  value,
  onChange,
  labelledBy,
}: PageTypeCardsProps) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="grid grid-cols-2 gap-2 sm:grid-cols-3"
    >
      {options.map((opt) => {
        const Icon = iconMap[opt.icon];
        const selected = value === opt.label;
        return (
          <button
            key={opt.label}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.label)}
            className={`group relative flex min-h-[5.5rem] flex-col items-start justify-between gap-3 rounded-lg border p-3 text-left transition-[border-color,background-color,box-shadow] duration-150 ${
              selected
                ? "border-foreground bg-surface-muted shadow-(--shadow-soft)"
                : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted"
            }`}
          >
            {Icon && (
              <span
                aria-hidden
                className={`flex size-8 items-center justify-center rounded-md border transition-colors ${
                  selected
                    ? "border-border-strong bg-card text-foreground"
                    : "border-border bg-surface-muted text-muted-foreground group-hover:text-foreground"
                }`}
              >
                <Icon className="size-4" strokeWidth={1.75} />
              </span>
            )}
            <span
              className={`text-[13px] leading-snug font-medium ${
                selected ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
              }`}
            >
              {opt.label}
            </span>
            <span
              aria-hidden
              className={`absolute top-3 right-3 flex size-4 items-center justify-center rounded-full transition-all duration-150 ${
                selected
                  ? "scale-100 bg-foreground text-background opacity-100"
                  : "scale-75 border border-border-strong opacity-0 group-hover:opacity-100"
              }`}
            >
              {selected && <Check className="size-2.5" strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
