import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatPrice } from "@/lib/product";

export function FinalCta() {
  return (
    <section className="pb-24 sm:pb-32">
      <div className="shell">
        <div className="relative overflow-hidden rounded-2xl bg-primary px-6 py-16 text-center text-primary-foreground shadow-[var(--shadow-float)] sm:px-12 sm:py-20">
          {/* Faint dot texture in the panel's own ink — no colour, no glow */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_60%_70%_at_50%_0%,#000_20%,transparent_100%)]"
          />

          <div className="relative mx-auto max-w-2xl">
            <h2 className="display text-4xl sm:text-5xl">Stop guessing at SEO.</h2>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-pretty text-primary-foreground/65 sm:text-lg">
              Paste your URL, read a free preview, and unlock an implementation plan
              your AI editor can execute today — {formatPrice()}, once.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/generate"
                className="btn btn-lg w-full bg-primary-foreground text-primary shadow-sm hover:bg-primary-foreground/90 sm:w-auto"
              >
                Analyze your site
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </Link>
              <Link
                href="/pricing"
                className="btn btn-lg w-full text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground sm:w-auto"
              >
                See pricing
              </Link>
            </div>

            <p className="tabular mt-6 font-mono text-xs text-primary-foreground/50">
              Free preview · {formatPrice()} one-time · delivered by email
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
