import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="group flex min-w-0 shrink-0 items-center gap-2 rounded-md"
      aria-label="SEO Prompt Generator — home"
    >
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-[7px] bg-foreground text-background shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z" />
          <path d="m20 20-4.2-4.2" />
        </svg>
      </span>
      {!compact && (
        <span className="truncate text-[14px] font-semibold tracking-[-0.01em]">
          SEO Prompt
          <span className="font-medium text-muted-foreground"> Generator</span>
        </span>
      )}
    </Link>
  );
}
