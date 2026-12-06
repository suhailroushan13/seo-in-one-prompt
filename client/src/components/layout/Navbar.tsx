"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/how", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/docs", label: "Docs" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl supports-backdrop-filter:bg-background/70">
      <div className="shell flex h-14 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                isActive(link.href)
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle className="hidden md:inline-flex" />
          <Link
            href="/generate"
            className="btn btn-solid hidden min-h-8 px-3 text-[13px] sm:inline-flex"
          >
            Get your prompt
          </Link>

          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger
              aria-label="Open menu"
              className="btn btn-ghost -mr-2 size-11 px-0 md:hidden"
            >
              <Menu className="size-5" strokeWidth={1.75} aria-hidden />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 md:hidden" />
              <Dialog.Popup className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background shadow-[var(--shadow-float)] transition-[opacity,transform] duration-200 ease-out outline-none data-ending-style:-translate-y-2 data-ending-style:opacity-0 data-starting-style:-translate-y-2 data-starting-style:opacity-0 md:hidden">
                <Dialog.Title className="sr-only">Menu</Dialog.Title>
                <div className="shell flex h-14 items-center justify-between gap-4">
                  <Logo />
                  <Dialog.Close
                    aria-label="Close menu"
                    className="btn btn-ghost -mr-2 size-11 px-0"
                  >
                    <X className="size-5" strokeWidth={1.75} aria-hidden />
                  </Dialog.Close>
                </div>

                <nav aria-label="Mobile" className="shell pb-6">
                  <ul className="border-t border-border">
                    {NAV_LINKS.map((link) => (
                      <li key={link.href} className="border-b border-border">
                        <Link
                          href={link.href}
                          onClick={() => setOpen(false)}
                          aria-current={isActive(link.href) ? "page" : undefined}
                          className={cn(
                            "flex min-h-12 items-center justify-between text-[15px] font-medium transition-colors",
                            isActive(link.href)
                              ? "text-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {link.label}
                          <ArrowRight
                            className="size-4 text-muted-foreground"
                            strokeWidth={1.75}
                            aria-hidden
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex items-center justify-between gap-3">
                    <span className="eyebrow">Theme</span>
                    <ThemeToggle />
                  </div>

                  <Link
                    href="/generate"
                    onClick={() => setOpen(false)}
                    className="btn btn-solid btn-lg mt-5 w-full"
                  >
                    Get your prompt
                  </Link>
                </nav>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
