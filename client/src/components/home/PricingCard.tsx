import Link from "next/link";
import { ArrowRight, Check, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { DELIVERABLES, PRICE, formatPrice } from "@/lib/product";

export function PricingCard({ id = "pricing" }: { id?: string }) {
  return (
    <section id={id} className="section scroll-mt-20 border-t border-border first:border-t-0">
      <div className="shell">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Pricing</p>
          <h2 className="heading mt-4">One price. One prompt.</h2>
          <p className="lede mt-4">
            Pay per prompt. Nothing recurring, nothing to cancel.
          </p>
        </div>

        <div className="bezel mx-auto mt-14 max-w-md shadow-[var(--shadow-lift)]">
          <Card className="gap-0 py-0 ring-0 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">
            <CardHeader className="pt-(--card-spacing)">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium">SEO implementation prompt</h3>
                <Badge variant="outline" className="gap-1.5 text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-brand" aria-hidden />
                  One-time
                </Badge>
              </div>

              <p className="mt-6 flex items-baseline gap-2.5">
                <span className="display tabular text-6xl sm:text-7xl">
                  {formatPrice()}
                </span>
                <span className="font-mono text-xs text-muted-foreground uppercase">
                  {PRICE.currency} · one-time
                </span>
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                A complete, page-specific prompt. No account, no subscription.
              </p>
            </CardHeader>

            <CardContent className="pt-(--card-spacing) pb-(--card-spacing)">
              <Separator />
              <ul className="mt-6 space-y-3.5">
                {DELIVERABLES.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-brand"
                      strokeWidth={2}
                      aria-hidden
                    />
                    <span className="text-sm leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>

              <Link href="/generate" className="btn btn-solid btn-lg mt-8 w-full">
                Get your prompt
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </Link>
            </CardContent>

            <CardFooter className="justify-center gap-2 bg-surface-muted/60 py-3.5 text-xs text-muted-foreground">
              <Lock className="size-3.5" strokeWidth={1.75} aria-hidden />
              Secure hosted checkout. Card details never touch our servers.
            </CardFooter>
          </Card>
        </div>
      </div>
    </section>
  );
}
