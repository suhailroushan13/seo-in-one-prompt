import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const LINKS = [
  { href: "/generate", label: "Generate a prompt" },
  { href: "/how", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/docs", label: "Documentation" },
];

export default function NotFound() {
  return (
    <div className="shell flex min-h-[60vh] items-center justify-center py-20">
      <div className="card-surface w-full max-w-md animate-fade-up p-8 text-center sm:p-10">
        <span className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground shadow-[var(--shadow-soft)]">
          <Compass className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
        <p className="eyebrow tabular mt-6">Error 404</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">Page not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
          That page does not exist, or it moved. Here is where most people are heading.
        </p>
        <Link href="/" className="btn btn-solid mt-7 max-sm:min-h-11">
          Back to home
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
        </Link>
        <nav aria-label="Popular pages" className="mt-7 border-t border-border pt-5">
          <ul className="flex flex-wrap items-center justify-center gap-1">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="btn btn-ghost h-9 min-h-9 px-3 text-[13px] max-sm:min-h-11">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
