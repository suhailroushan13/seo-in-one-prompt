import Link from "next/link";
import { Logo } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { SITE_NAME } from "@/lib/product";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/generate", label: "Generate a prompt" },
      { href: "/how", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/docs", label: "Documentation" },
      { href: "mailto:support@seopromptai.com", label: "Email support" },
    ],
  },
];

const linkClass =
  "text-sm text-muted-foreground transition-colors hover:text-foreground";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="overflow-hidden border-t border-border" role="contentinfo">
      <div className="shell pt-16 pb-10">
        <div className="grid gap-12 sm:grid-cols-2 md:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))]">
          <div className="space-y-4 sm:col-span-2 md:col-span-1">
            <Logo />
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              One structured, copy-ready SEO implementation prompt for your page.
              No sign-up, no subscription.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="eyebrow">{column.title}</h2>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.href.startsWith("mailto:") ? (
                      <a href={link.href} className={linkClass}>
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className={linkClass}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular font-mono text-xs text-muted-foreground">
            © {year} {SITE_NAME}
          </p>
          <div className="flex items-center justify-between gap-5 sm:justify-end">
            <p className="text-xs text-muted-foreground">
              Built by{" "}
              <Link
                href="https://suhailroushan.com"
                target="_blank"
                rel="noopener"
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                Suhail Roushan
              </Link>
            </p>
            <ThemeToggle />
          </div>
        </div>
      </div>

      <div aria-hidden className="shell">
        <div className="wordmark -mb-[0.1em] text-center whitespace-nowrap">
          SEO Prompt
        </div>
      </div>
    </footer>
  );
}
