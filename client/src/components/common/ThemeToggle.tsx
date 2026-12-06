"use client";

import { useEffect, useState } from "react";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Radio } from "@base-ui/react/radio";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark" | "system";

const OPTIONS: Array<{ value: Theme; label: string; Icon: typeof Sun }> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

const THEME_EVENT = "themetoggle:change";

function apply(theme: Theme) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = theme === "dark" || (theme === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", isDark);
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    const initial: Theme =
      stored === "dark" || stored === "light" ? stored : "system";
    setTheme(initial);
    setMounted(true);
    apply(initial);
  }, []);

  // Keep every toggle on the page (navbar, mobile menu, footer) in sync.
  useEffect(() => {
    const onSync = (event: Event) => {
      const next = (event as CustomEvent<Theme>).detail;
      if (next) setTheme(next);
    };
    window.addEventListener(THEME_EVENT, onSync);
    return () => window.removeEventListener(THEME_EVENT, onSync);
  }, []);

  useEffect(() => {
    if (!mounted || theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [mounted, theme]);

  const select = (next: Theme) => {
    setTheme(next);
    if (next === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", next);
    apply(next);
    window.dispatchEvent(new CustomEvent<Theme>(THEME_EVENT, { detail: next }));
  };

  return (
    <RadioGroup<Theme>
      aria-label="Colour theme"
      value={theme}
      onValueChange={(value) => select(value)}
      data-mounted={mounted ? "true" : "false"}
      className={cn(
        "group/theme inline-flex h-8 items-center gap-px rounded-full border border-border bg-surface-muted p-0.5",
        className
      )}
    >
      {OPTIONS.map(({ value, label, Icon }) => (
        <Radio.Root
          key={value}
          value={value}
          aria-label={`${label} theme`}
          title={`${label} theme`}
          className="flex size-6.5 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,box-shadow] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring group-data-[mounted=true]/theme:data-checked:bg-background group-data-[mounted=true]/theme:data-checked:text-foreground group-data-[mounted=true]/theme:data-checked:shadow-[var(--shadow-soft)] group-data-[mounted=true]/theme:data-checked:ring-1 group-data-[mounted=true]/theme:data-checked:ring-border"
        >
          <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
