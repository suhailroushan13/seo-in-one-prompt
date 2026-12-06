"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowUpLeft, Sparkles } from "lucide-react";

const SUGGESTION_MAP: Record<string, string[]> = {
  hire: [
    "hire remote developers",
    "hire freelance developers",
    "hire developers from github",
    "hire full stack developers",
    "hire software engineers",
    "hire offshore developers",
    "hire dedicated developers",
    "hire mobile app developers",
  ],
  seo: [
    "seo optimization tools",
    "seo strategy generator",
    "seo audit checklist",
    "seo content writing",
    "seo keyword research tool",
    "local seo optimization",
    "technical seo guide",
    "seo competitor analysis",
  ],
  saas: [
    "saas landing page builder",
    "saas pricing strategy",
    "saas marketing tools",
    "saas seo optimization",
    "saas onboarding best practices",
    "saas growth hacking",
    "saas customer retention",
    "saas content marketing",
  ],
  blog: [
    "blog seo best practices",
    "blog content strategy",
    "blog post template",
    "blog keyword research",
    "blog monetization strategies",
    "blog traffic growth tips",
    "blog writing tools",
    "blog engagement techniques",
  ],
  ecommerce: [
    "ecommerce seo strategy",
    "ecommerce product pages",
    "ecommerce conversion optimization",
    "ecommerce content marketing",
    "ecommerce site speed optimization",
    "ecommerce email marketing",
    "ecommerce checkout optimization",
    "ecommerce product descriptions seo",
  ],
  developer: [
    "developer portfolio seo",
    "developer documentation site",
    "developer tools landing page",
    "developer hiring platform",
    "developer blog seo",
    "developer community building",
    "open source project seo",
    "developer relations strategy",
  ],
  ai: [
    "ai tools for seo",
    "ai content generator",
    "ai writing assistant",
    "ai powered analytics",
    "ai chatbot for website",
    "ai image generator",
    "ai marketing automation",
    "ai personalization engine",
  ],
  food: [
    "order food online",
    "food delivery app",
    "restaurant near me",
    "best restaurants in city",
    "food ordering platform",
    "meal delivery service",
    "online catering service",
    "restaurant reservation app",
  ],
  fitness: [
    "online fitness coaching",
    "fitness app workout plans",
    "home workout routines",
    "personal trainer online",
    "fitness equipment reviews",
    "gym membership deals",
    "yoga classes online",
    "weight loss programs",
  ],
  travel: [
    "travel booking platform",
    "cheap flights search",
    "hotel deals online",
    "travel itinerary planner",
    "vacation packages deals",
    "travel insurance comparison",
    "adventure travel destinations",
    "last minute travel deals",
  ],
  real: [
    "real estate listings",
    "buy property online",
    "real estate agent near me",
    "real estate investment tips",
    "property management software",
    "home buying guide",
    "real estate market analysis",
    "commercial real estate listings",
  ],
  marketing: [
    "digital marketing strategy",
    "content marketing tools",
    "social media marketing",
    "email marketing platform",
    "marketing automation software",
    "influencer marketing platform",
    "ppc advertising management",
    "marketing analytics dashboard",
  ],
  education: [
    "online courses platform",
    "e-learning website builder",
    "education app development",
    "online tutoring service",
    "student management system",
    "course creation tools",
    "learning management system",
    "educational content strategy",
  ],
  finance: [
    "personal finance app",
    "investment portfolio tracker",
    "budgeting tools online",
    "fintech startup marketing",
    "loan comparison platform",
    "cryptocurrency exchange",
    "financial planning software",
    "accounting software for small business",
  ],
  health: [
    "telemedicine platform",
    "health and wellness blog",
    "mental health app",
    "healthcare appointment booking",
    "health insurance comparison",
    "patient portal software",
    "medical practice marketing",
    "health tracking wearable",
  ],
};

function getSuggestions(keyword: string): string[] {
  const lower = keyword.toLowerCase().trim();
  if (!lower) return [];

  for (const [key, suggestions] of Object.entries(SUGGESTION_MAP)) {
    if (lower.includes(key)) {
      return suggestions.filter(
        (s) => s !== lower
      ).slice(0, 6);
    }
  }

  if (lower.length >= 3) {
    return [
      `${lower} best practices`,
      `${lower} strategy guide`,
      `${lower} for beginners`,
      `${lower} tools`,
      `${lower} tips and tricks`,
      `best ${lower} services`,
    ];
  }

  return [];
}

interface KeywordSuggestionsProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  id?: string;
  describedBy?: string;
}

export function KeywordSuggestions({
  value,
  onChange,
  placeholder,
  invalid,
  id,
  describedBy,
}: KeywordSuggestionsProps) {
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSuggestions(getSuggestions(value));
    }, 300);
    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const showSuggestions = focused && suggestions.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        className="field-control"
      />
      {showSuggestions && (
        <div className="animate-fade-in absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border border-border bg-popover p-1 shadow-(--shadow-lift)">
          <div className="flex items-center gap-1.5 px-2 pt-1.5 pb-1">
            <Sparkles className="size-3 text-brand" strokeWidth={1.75} aria-hidden />
            <span className="eyebrow text-[10px]">Suggestions</span>
          </div>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                onChange(s);
                setFocused(false);
              }}
              className="group flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:bg-surface-muted focus-visible:text-foreground"
            >
              <span className="truncate">{s}</span>
              <ArrowUpLeft
                aria-hidden
                strokeWidth={1.75}
                className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
