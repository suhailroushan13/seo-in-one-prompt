/**
 * Turns a fetched page into a prefilled FormState + SiteInsights.
 *
 * - "ai" mode (DEEPSEEK_API_KEY set): a DeepSeek model reads the page signals
 *   (no web search) and returns a JSON object validated against a zod schema;
 *   competitors and keyword angles come from the model's own knowledge.
 *   Select-type fields are coerced onto the option lists in types.ts.
 * - "basic" mode: deterministic heuristics over the same signals. Used as the
 *   fallback for any AI failure, so analysis always completes.
 *
 * The `issues` list is always computed from the real fetch (both modes).
 */
import { createDeepSeek } from "@ai-sdk/deepseek";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import { z } from "zod";
import {
  ANALYTICS_OPTIONS,
  CDN_OPTIONS,
  CONTENT_LENGTH_OPTIONS,
  CONTENT_STYLE_OPTIONS,
  CONTENT_TONE_OPTIONS,
  IMAGE_FORMAT_OPTIONS,
  LOAD_TARGET_OPTIONS,
  PAGE_TYPE_OPTIONS,
  RENDERING_OPTIONS,
  SEARCH_INTENT_OPTIONS,
  SITEMAP_OPTIONS,
  STRUCTURED_DATA_OPTIONS,
  TECH_OPTIONS,
  TITLE_FORMAT_OPTIONS,
  getDefaultFormState,
  type FormState,
} from "./types";
import type { AnalysisSource, SiteInsights } from "./analysis";
import type { FetchedSite, PageSignals } from "./siteFetch";

/**
 * DeepSeek retired the `deepseek-chat` / `deepseek-reasoner` aliases on
 * 2026-07-24; `deepseek-flash` is the alias for the current V4.x Flash model.
 */
export const DEFAULT_DEEPSEEK_MODEL = "deepseek-flash";
/** Page fetch (≤ 8s + 3s aux probes) + AI must stay inside maxDuration 60. */
const AI_TIMEOUT_MS = 38_000;
const MAX_ISSUES = 8;

export interface SiteAnalysis {
  form: FormState;
  insights: SiteInsights;
  source: AnalysisSource;
}

export function isAiConfigured(): boolean {
  return !!process.env.DEEPSEEK_API_KEY?.trim();
}

/* ------------------------------------------------------------------------ */
/* Option lists + coercion                                                   */
/* ------------------------------------------------------------------------ */

const PAGE_TYPES = PAGE_TYPE_OPTIONS.map((o) => o.label) as string[];
const SEARCH_INTENTS = SEARCH_INTENT_OPTIONS.map((o) => o.value) as string[];

export const SELECT_OPTIONS: Partial<Record<keyof FormState, readonly string[]>> = {
  techStack: TECH_OPTIONS,
  pageType: PAGE_TYPES,
  searchIntent: SEARCH_INTENTS,
  contentStyle: CONTENT_STYLE_OPTIONS,
  contentTone: CONTENT_TONE_OPTIONS,
  contentLength: CONTENT_LENGTH_OPTIONS,
  titleFormat: TITLE_FORMAT_OPTIONS,
  rendering: RENDERING_OPTIONS,
  structuredData: STRUCTURED_DATA_OPTIONS,
  sitemap: SITEMAP_OPTIONS,
  imageFormat: IMAGE_FORMAT_OPTIONS,
  loadTarget: LOAD_TARGET_OPTIONS,
  cdn: CDN_OPTIONS,
  analytics: ANALYTICS_OPTIONS,
};

/** Maps a free-form value onto one of `options`, or returns `fallback`. */
export function coerceOption(value: unknown, options: readonly string[], fallback: string): string {
  if (typeof value !== "string") return fallback;
  const v = value.trim();
  if (!v) return fallback;
  if (options.includes(v)) return v;
  const lower = v.toLowerCase();
  const exactCi = options.find((o) => o.toLowerCase() === lower);
  if (exactCi) return exactCi;
  const prefix = options.find((o) => o.toLowerCase().startsWith(lower) || lower.startsWith(o.toLowerCase()));
  if (prefix) return prefix;
  const head = options.find((o) => lower.includes(o.toLowerCase().split(/[\s(]/)[0]) && o.length > 3);
  return head ?? fallback;
}

/* ------------------------------------------------------------------------ */
/* Text helpers                                                              */
/* ------------------------------------------------------------------------ */

const STOPWORDS = new Set(
  (
    "a an and are as at be by for from has have how in into is it its of on or our that the their this to " +
    "was we what when where which who why will with you your yours us all any can get more most new not now " +
    "one out over own so than then them they these those up very just also make makes made build built use " +
    "used using do does done best way ways every each about across after before between both here there " +
    "home page welcome official site website learn read more start started today free try sign log login " +
    "via per off let lets need help helps like than i me my mine it's we're you're don't"
  ).split(/\s+/)
);

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .split(/[^a-z0-9'+#.-]+/)
    .map((w) => w.replace(/^[.'-]+|[.'-]+$/g, ""))
    .filter(Boolean);

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

const firstSentence = (text: string) => {
  const m = /^(.{20,260}?[.!?])(\s|$)/.exec(text.trim());
  return (m ? m[1] : truncate(text.trim(), 220)).trim();
};

function titleSegments(title: string): string[] {
  return title
    .split(/\s+[|–—·•:\-]\s+|\s*\|\s*|\s+[–—]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function domainLabel(domain: string): string {
  const parts = domain.replace(/^www\./, "").split(".");
  if (parts.length >= 3 && parts[parts.length - 2].length <= 3) return parts[parts.length - 3];
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

/* ------------------------------------------------------------------------ */
/* Basic mode                                                                */
/* ------------------------------------------------------------------------ */

function inferBrand(signals: PageSignals, domain: string): { brand: string; brandSegment: string | null } {
  const label = domainLabel(domain);
  const segments = titleSegments(signals.title);
  const matching = segments.find((s) => {
    const a = alnum(s);
    return a && a.length <= 40 && (a.includes(alnum(label)) || alnum(label).includes(a));
  });

  const siteName = (signals.og.site_name ?? "").trim();
  if (siteName && siteName.length <= 40) return { brand: siteName, brandSegment: matching ?? null };
  if (matching && matching.split(/\s+/).length <= 4) return { brand: matching, brandSegment: matching };
  const pretty = label.charAt(0).toUpperCase() + label.slice(1);
  return { brand: pretty, brandSegment: null };
}

/** UI / store chrome that is never a keyword. */
const BOILERPLATE_GRAMS =
  /\b(?:regular|sale|unit|compare at) price\b|\bprice\b.*\b(?:from|to)\b|\b(?:add to|view) cart\b|\bsold out\b|\bfree shipping\b|\bshop (?:now|all)\b|\bview all\b|\bskip to\b|\bnext steps\b|\bprivacy policy\b|\bterms (?:of|and)\b|\bcookie\b|\ball rights\b|\bcopyright\b|\bpersonal information\b/;

function scoreNgrams(signals: PageSignals, brand: string, domain: string): string[] {
  // Only the brand's own name tokens are excluded ("WordPress News" keeps "news").
  const brandTokens = new Set([alnum(brand), ...words(domainLabel(domain))]);
  // Grams that are just part of the brand ("death wish" in "Death Wish Coffee").
  const brandPhrase = ` ${words(brand).join(" ")} `;
  const scores = new Map<string, number>();
  const addPhrase = (phrase: string, weight: number) => {
    const tokens = words(phrase);
    for (let n = 2; n <= 3; n += 1) {
      for (let i = 0; i + n <= tokens.length; i += 1) {
        const gram = tokens.slice(i, i + n);
        if (STOPWORDS.has(gram[0]) || STOPWORDS.has(gram[n - 1])) continue;
        if (gram.some((t) => brandTokens.has(t) || t.length < 2 || /^#?\d+$/.test(t) || /'(?:ll|re|ve|d|t|m)$/.test(t))) {
          continue;
        }
        const key0 = gram.join(" ");
        if (brandPhrase.includes(` ${key0} `) || BOILERPLATE_GRAMS.test(key0)) continue;
        // "infrastructure to grow" is a worse keyword than "financial infrastructure".
        const middleStop = n === 3 && STOPWORDS.has(gram[1]);
        const key = gram.join(" ");
        scores.set(key, (scores.get(key) ?? 0) + weight * (middleStop ? 0.35 : n === 3 ? 1.15 : 1));
      }
    }
  };
  // Never join words across sentence / clause boundaries.
  const add = (text: string, weight: number) =>
    text.split(/[,;:!?|()[\]{}"“”–—•·\n]+|\.(?=\s|$)|\s-\s/).forEach((phrase) => addPhrase(phrase, weight));
  add(signals.title, 4);
  signals.h1.forEach((h) => add(h, 3));
  add(signals.metaDescription || signals.og.description || "", 2.5);
  signals.h2.forEach((h) => add(h, 1.5));
  signals.h3.forEach((h) => add(h, 0.75));
  add(signals.textExcerpt, 0.4);

  const ranked = Array.from(scores.entries())
    .filter(([, score]) => score >= 1.5)
    .sort((a, b) => b[1] - a[1]);

  // Overlapping grams collapse into one; the longer phrase wins when it scores
  // close to the shorter one ("fair trade coffee" over "fair trade").
  const out: Array<[string, number]> = [];
  for (const [gram, score] of ranked) {
    const i = out.findIndex(([kept]) => kept.includes(gram) || gram.includes(kept));
    if (i === -1) out.push([gram, score]);
    else if (gram.length > out[i][0].length && gram.includes(out[i][0]) && score >= out[i][1] * 0.6) out[i] = [gram, score];
    if (out.length >= 8) break;
  }
  return out.map(([gram]) => gram);
}

const PERSON_NAME = /^[A-Z][a-z]+(?:[ -][A-Z][a-z'’.-]+){1,2}$/;

function guessPageType(signals: PageSignals, url: URL, brand: string): string {
  const hay = [
    signals.title,
    signals.metaDescription,
    signals.og.type ?? "",
    ...signals.h1,
    ...signals.h2,
    signals.textExcerpt.slice(0, 1500),
  ]
    .join(" ")
    .toLowerCase();
  const path = url.pathname.toLowerCase();
  const host = url.hostname.toLowerCase();
  const tech = signals.detectedTech;
  const ld = signals.jsonLdTypes.map((t) => t.toLowerCase());
  const count = (re: RegExp) => (hay.match(re) ?? []).length;

  const scores: Record<string, number> = {
    // Tie-breaker only: a page with no signals at all is most often a product page.
    "SaaS Landing Page": 0.5,
    "Blog / Content Site": 0,
    "Portfolio / Personal Brand": 0,
    "E-commerce": 0,
    "Full Web App": 0,
    "Documentation Site": 0,
  };
  if (tech.includes("Shopify")) scores["E-commerce"] += 6;
  if (ld.some((t) => t === "product" || t === "offer" || t === "store")) scores["E-commerce"] += 4;
  scores["E-commerce"] += Math.min(4, count(/\b(add to cart|shop now|free shipping|checkout|in stock|buy now|collections?)\b/g));

  if (host.startsWith("docs.") || /^\/docs\b/.test(path) || tech.includes("Docusaurus")) scores["Documentation Site"] += 6;
  scores["Documentation Site"] += Math.min(3, count(/\b(documentation|api reference|getting started|quickstart|installation)\b/g));

  if (host.startsWith("blog.") || /^\/(blog|posts?|articles?|news)\b/.test(path) || tech.includes("Ghost")) {
    scores["Blog / Content Site"] += 5;
  }
  if (ld.some((t) => t === "blogposting" || t === "article" || t === "newsarticle" || t === "blog")) {
    scores["Blog / Content Site"] += 3;
  }
  scores["Blog / Content Site"] += Math.min(3, count(/\b(read more|min read|posted on|latest posts|subscribe to (our|my) newsletter)\b/g));
  if (signals.hasFeed) scores["Blog / Content Site"] += 3;
  // Many post dates ("Mar 12, 2024", "2024-03-12") in the visible text.
  const dates =
    signals.textExcerpt.match(
      /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? \d{1,2},? \d{4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{4}\b/gi
    ) ?? [];
  if (dates.length >= 3) scores["Blog / Content Site"] += 2;

  if (ld.includes("person") || ld.includes("profilepage")) scores["Portfolio / Personal Brand"] += 4;
  // The site is named after a person: "Brittany Chiang" on brittanychiang.com.
  if (PERSON_NAME.test(brand.trim())) {
    const label = alnum(domainLabel(host));
    const name = alnum(brand);
    scores["Portfolio / Personal Brand"] += label === name || (label.length >= 4 && name.includes(label)) ? 4 : 1.5;
    // A personal site with a feed and dated posts is a blog first.
    if (signals.hasFeed) scores["Blog / Content Site"] += 1;
  }
  scores["Portfolio / Personal Brand"] += Math.min(
    4,
    count(/\b(portfolio|my work|about me|hire me|i'm a|i am a|selected work|case studies)\b/g)
  );

  scores["SaaS Landing Page"] += Math.min(
    5,
    count(/\b(pricing|free trial|get started|start for free|book a demo|request a demo|sign up|platform|integrations?)\b/g)
  );
  if (ld.includes("softwareapplication")) scores["SaaS Landing Page"] += 3;

  if (host.startsWith("app.") || /^\/(app|dashboard)\b/.test(path)) scores["Full Web App"] += 5;
  if (signals.hints.spaShell) scores["Full Web App"] += 2;
  scores["Full Web App"] += Math.min(2, count(/\b(dashboard|log in to|sign in to your account)\b/g));

  return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
}

function guessTitleFormat(title: string, brandSegment: string | null): string {
  if (!brandSegment || !title) return TITLE_FORMAT_OPTIONS[0];
  const segments = titleSegments(title);
  if (segments.length < 2) return TITLE_FORMAT_OPTIONS[0];
  const brandFirst = segments[0] === brandSegment;
  if (brandFirst) return /^[^|]+:\s/.test(title) && !title.includes("|") ? TITLE_FORMAT_OPTIONS[3] : TITLE_FORMAT_OPTIONS[0];
  if (/\s[—–-]\s/.test(title)) return TITLE_FORMAT_OPTIONS[1];
  return TITLE_FORMAT_OPTIONS[2];
}

interface TechMapping {
  techStack: string;
  customStack: string;
  detected: boolean;
}

function mapTechStack(signals: PageSignals): TechMapping {
  const t = signals.detectedTech;
  const has = (name: string) => t.includes(name);
  const extras = ["Tailwind CSS", "TypeScript"].filter(has);

  if (has("Next.js")) {
    if (signals.hints.nextPagesRouter && !signals.hints.nextAppRouter) {
      return { techStack: TECH_OPTIONS[1], customStack: "", detected: true };
    }
    const host = has("Vercel") ? " on Vercel" : "";
    return {
      techStack: "custom",
      customStack: `Next.js (App Router)${extras.length ? ` + ${extras.join(" + ")}` : ""}${host}`,
      detected: true,
    };
  }
  if (has("Remix") || has("React Router")) return { techStack: TECH_OPTIONS[3], customStack: "", detected: true };
  if (has("SvelteKit")) return { techStack: TECH_OPTIONS[4], customStack: "", detected: true };
  if (has("Vite") && !has("Vue")) return { techStack: TECH_OPTIONS[2], customStack: "", detected: true };

  const platform = ["Nuxt", "Astro", "Gatsby", "WordPress", "Shopify", "Webflow", "Framer", "Squarespace", "Wix", "Ghost", "Hugo", "Docusaurus", "Jekyll", "Angular", "Vue"].find(has);
  if (platform) {
    return {
      techStack: "custom",
      customStack: `${platform}${extras.length ? ` + ${extras.join(" + ")}` : ""}`,
      detected: true,
    };
  }
  // No framework fingerprint: most likely a hand-built / static site.
  return { techStack: TECH_OPTIONS[5], customStack: "", detected: false };
}

function mapCdn(signals: PageSignals): { value: string; detected: boolean } {
  const t = signals.detectedTech;
  if (t.includes("Vercel")) return { value: CDN_OPTIONS[0], detected: true };
  if (t.includes("Cloudflare")) return { value: CDN_OPTIONS[1], detected: true };
  if (t.includes("AWS CloudFront")) return { value: CDN_OPTIONS[2], detected: true };
  return { value: CDN_OPTIONS[3], detected: false };
}

function mapAnalytics(signals: PageSignals): { value: string; detected: boolean } {
  const a = signals.hints.analytics;
  if (a.includes("Google Analytics")) return { value: ANALYTICS_OPTIONS[0], detected: true };
  if (a.includes("Plausible")) return { value: ANALYTICS_OPTIONS[1], detected: true };
  if (a.includes("Vercel Analytics")) return { value: ANALYTICS_OPTIONS[2], detected: true };
  if (a.includes("PostHog")) return { value: ANALYTICS_OPTIONS[3], detected: true };
  return { value: ANALYTICS_OPTIONS[0], detected: false };
}

function mapRendering(signals: PageSignals): string {
  const t = signals.detectedTech;
  if (signals.hints.spaShell) return RENDERING_OPTIONS[3];
  if (t.includes("Next.js")) {
    if (signals.hints.noStore) return RENDERING_OPTIONS[1];
    if (signals.hints.cacheHit) return RENDERING_OPTIONS[2];
    return RENDERING_OPTIONS[0];
  }
  if (t.some((x) => ["Remix", "React Router", "Nuxt", "SvelteKit", "WordPress", "Shopify", "PHP", "ASP.NET"].includes(x))) {
    return RENDERING_OPTIONS[1];
  }
  return RENDERING_OPTIONS[0];
}

const STRUCTURED_BY_TYPE: Record<string, string> = {
  "SaaS Landing Page": STRUCTURED_DATA_OPTIONS[0],
  "Blog / Content Site": STRUCTURED_DATA_OPTIONS[2],
  "Portfolio / Personal Brand": STRUCTURED_DATA_OPTIONS[1],
  "E-commerce": STRUCTURED_DATA_OPTIONS[3],
  "Full Web App": STRUCTURED_DATA_OPTIONS[0],
  "Documentation Site": STRUCTURED_DATA_OPTIONS[2],
};

const INTENT_BY_TYPE: Record<string, string> = {
  "SaaS Landing Page": SEARCH_INTENTS[0],
  "Blog / Content Site": SEARCH_INTENTS[1],
  "Portfolio / Personal Brand": SEARCH_INTENTS[3],
  "E-commerce": SEARCH_INTENTS[2],
  "Full Web App": SEARCH_INTENTS[0],
  "Documentation Site": SEARCH_INTENTS[1],
};

function guessAudience(signals: PageSignals): string {
  const text = `${signals.title} ${signals.metaDescription} ${signals.h1.join(" ")} ${signals.h2.join(" ")} ${signals.textExcerpt.slice(0, 2500)}`;
  const re =
    /\bfor (developers|designers|engineers|engineering teams|product teams|teams|startups|small businesses|businesses|enterprises|agencies|marketers|creators|freelancers|students|founders|ecommerce brands|online stores|sellers|recruiters|investors|families|parents|kids|enterprise)\b/gi;
  const found: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && found.length < 4) {
    const v = m[1].toLowerCase();
    if (!found.includes(v)) found.push(v);
  }
  if (!found.length) return "";
  const list = found.length > 1 ? `${found.slice(0, -1).join(", ")} and ${found[found.length - 1]}` : found[0];
  return list.charAt(0).toUpperCase() + list.slice(1);
}

/** Concrete, verifiable issues from the fetch. Most important first. */
export function auditIssues(signals: PageSignals, url: URL): string[] {
  const issues: string[] = [];
  const push = (text: string) => issues.push(text);

  if (/noindex/.test(signals.robotsMeta)) push(`Page is set to noindex (robots meta: "${signals.robotsMeta}") — it can't rank in search.`);
  if (!signals.https) push("Page is served over HTTP, not HTTPS.");
  if (!signals.title) push("Missing <title> tag.");
  else if (signals.title.length > 60) push(`Title is ${signals.title.length} characters — likely truncated in search results (aim for ≤ 60).`);
  else if (signals.title.length < 15) push(`Title is only ${signals.title.length} characters — too short to target a keyword.`);

  if (!signals.metaDescription) push("Missing meta description.");
  else if (signals.metaDescription.length > 160) push(`Meta description is ${signals.metaDescription.length} characters — will be cut off (aim for 120–160).`);
  else if (signals.metaDescription.length < 70) push(`Meta description is only ${signals.metaDescription.length} characters — too short to earn the click.`);

  if (signals.h1Count === 0) push("No <h1> heading on the page.");
  else if (signals.h1Count > 1) push(`${signals.h1Count} <h1> headings — use exactly one.`);

  if (!signals.canonical) push("No canonical link tag.");
  else {
    try {
      const canonical = new URL(signals.canonical, url);
      if (canonical.hostname.replace(/^www\./, "") !== url.hostname.replace(/^www\./, "")) {
        push(`Canonical points to a different host (${canonical.hostname}).`);
      }
    } catch {
      push("Canonical link tag has an invalid URL.");
    }
  }

  if (!signals.jsonLdTypes.length) push("No JSON-LD structured data found.");
  if (signals.wordCount < 150) {
    push(
      signals.hints.spaShell
        ? `Only ~${signals.wordCount} words of crawlable text in the HTML — content appears to be rendered client-side.`
        : `Only ~${signals.wordCount} words of crawlable text on the page — thin content for search engines.`
    );
  }
  const ogMissing = ["title", "description", "image"].filter((k) => !signals.og[k]);
  if (ogMissing.length) push(`Missing Open Graph tags: ${ogMissing.map((k) => `og:${k}`).join(", ")}.`);
  if (signals.imagesMissingAlt > 0) {
    push(`${signals.imagesMissingAlt} of ${signals.images} images have no alt attribute.`);
  }
  if (!signals.sitemapXml && !signals.robotsTxtSitemaps.length) push("No sitemap found at /sitemap.xml or declared in robots.txt.");
  if (!signals.robotsTxt) push("No robots.txt file found.");
  if (!signals.twitter.card) push("Missing twitter:card meta tag.");
  if (!signals.lang) push('Missing lang attribute on <html>.');
  if (!signals.viewport) push("Missing viewport meta tag (mobile rendering).");
  if (signals.internalLinks < 3) push(`Only ${signals.internalLinks} internal links on the page — weak internal linking.`);

  return issues.slice(0, MAX_ISSUES);
}

interface BasicResult extends SiteAnalysis {
  detected: { tech: boolean; cdn: boolean; analytics: boolean };
}

export function basicAnalysis(site: FetchedSite): BasicResult {
  const { signals } = site;
  const url = new URL(site.url);
  const form = getDefaultFormState();
  const { brand, brandSegment } = inferBrand(signals, site.domain);
  const pageType = guessPageType(signals, url, brand);

  // Keywords
  const grams = scoreNgrams(signals, brand, site.domain);
  const nonBrandTitle = titleSegments(signals.title).filter((s) => s !== brandSegment);
  const titleKw = nonBrandTitle
    .map((s) => s.replace(/[.!?]+$/, "").trim())
    .find((s) => {
      const n = s.split(/\s+/).length;
      return n >= 2 && n <= 4;
    });
  const product = brand.replace(/\s*\b(docs|documentation|developer docs)\b\s*/gi, " ").trim() || brand;
  const primaryKw = (
    titleKw ??
    // Docs pages rank for "<product> documentation" far more than any body phrase.
    (pageType === "Documentation Site" ? `${product} documentation` : undefined) ??
    grams[0] ??
    signals.h1[0]?.split(/\s+/).slice(0, 5).join(" ") ??
    // Nothing better on the page: the brand itself is the navigational keyword.
    brand
  ).toLowerCase();
  const metaKeywords = signals.metaKeywords
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k && k.length <= 50);
  const secondary = [...grams, ...metaKeywords]
    .filter((k) => k && k !== primaryKw && !primaryKw.includes(k))
    .filter((k, i, arr) => arr.indexOf(k) === i)
    .slice(0, 5);

  const tech = mapTechStack(signals);
  const cdn = mapCdn(signals);
  const analytics = mapAnalytics(signals);
  const isNext = signals.detectedTech.includes("Next.js");
  // A description that is just the site name ("Julia Evans") says nothing.
  const description = [signals.metaDescription, signals.og.description ?? ""]
    .map((d) => d.trim())
    .find((d) => d.length >= 40 && alnum(d) !== alnum(brand) && alnum(d) !== alnum(signals.title)) ?? "";
  const sentence = firstSentence(signals.textExcerpt);
  const usableSentence = /[.!?]$/.test(sentence) && sentence.split(/\s+/).length >= 8 ? sentence : "";

  form.brandName = brand;
  form.domainName = url.origin;
  form.projectDesc = truncate(
    description || usableSentence || `${brand} — ${pageType.toLowerCase()} at ${site.domain}.`,
    400
  );
  form.techStack = tech.techStack;
  form.customStack = tech.customStack;
  form.pageType = pageType;
  form.primaryKw = primaryKw;
  form.secondaryKw = secondary.join(", ");
  form.searchIntent = INTENT_BY_TYPE[pageType] ?? SEARCH_INTENTS[0];
  form.audience = guessAudience(signals);
  form.competitors = "";
  form.contentStyle =
    pageType === "Documentation Site" || /\b(api|sdk|developers?|cli)\b/i.test(`${signals.title} ${signals.metaDescription}`)
      ? CONTENT_STYLE_OPTIONS[2]
      : pageType === "E-commerce"
        ? CONTENT_STYLE_OPTIONS[3]
        : pageType === "Blog / Content Site" || pageType === "Portfolio / Personal Brand"
          ? CONTENT_STYLE_OPTIONS[1]
          : CONTENT_STYLE_OPTIONS[0];
  form.contentTone =
    pageType === "Documentation Site" || pageType === "Blog / Content Site"
      ? CONTENT_TONE_OPTIONS[3]
      : pageType === "Portfolio / Personal Brand"
        ? CONTENT_TONE_OPTIONS[1]
        : pageType === "E-commerce" || pageType === "SaaS Landing Page"
          ? CONTENT_TONE_OPTIONS[2]
          : CONTENT_TONE_OPTIONS[0];
  form.contentLength =
    pageType === "Documentation Site" || pageType === "Blog / Content Site"
      ? CONTENT_LENGTH_OPTIONS[2]
      : CONTENT_LENGTH_OPTIONS[1];
  form.pageTitle = signals.title && signals.title.length <= 65 ? signals.title : "";
  form.metaDesc =
    signals.metaDescription && signals.metaDescription.length >= 70 && signals.metaDescription.length <= 160
      ? signals.metaDescription
      : "";
  form.ogImage = (() => {
    try {
      return signals.og.image ? new URL(signals.og.image, url).toString() : "";
    } catch {
      return "";
    }
  })();
  form.titleFormat = guessTitleFormat(signals.title, brandSegment);
  form.rendering = mapRendering(signals);
  form.structuredData = STRUCTURED_BY_TYPE[pageType] ?? STRUCTURED_DATA_OPTIONS[0];
  form.sitemap = isNext ? SITEMAP_OPTIONS[0] : SITEMAP_OPTIONS[1];
  form.imageFormat = isNext ? IMAGE_FORMAT_OPTIONS[2] : IMAGE_FORMAT_OPTIONS[0];
  form.robotsRules = "";
  form.loadTarget = LOAD_TARGET_OPTIONS[1];
  form.cdn = cdn.value;
  form.analytics = analytics.value;
  form.extraNotes = "";

  const summary = description
    ? truncate(firstSentence(description), 240)
    : `${brand} — ${pageType.toLowerCase()} at ${site.domain}.`;

  return {
    form,
    insights: {
      summary,
      detectedTech: signals.detectedTech,
      competitors: [],
      keywords: [primaryKw, ...secondary].filter(Boolean).slice(0, 8),
      issues: auditIssues(signals, url),
    },
    source: "basic",
    detected: { tech: tech.detected, cdn: cdn.detected, analytics: analytics.detected },
  };
}

/* ------------------------------------------------------------------------ */
/* AI mode                                                                   */
/* ------------------------------------------------------------------------ */

const optionsHint = (opts: readonly string[]) => `One of exactly: ${opts.map((o) => JSON.stringify(o)).join(", ")}`;

const aiSchema = z.object({
  brandName: z.string().describe("Brand / product name exactly as the site writes it"),
  projectDesc: z.string().describe("1–2 sentences: what the product/site is and who it's for"),
  pageType: z.string().describe(optionsHint(PAGE_TYPES)),
  techStack: z.string().describe(`${optionsHint(TECH_OPTIONS)}. Use "custom" when none fits.`),
  customStack: z.string().describe('Short stack description when techStack is "custom", else ""'),
  primaryKw: z.string().describe("The single best primary keyword (2–4 words, lowercase) this page should rank for"),
  secondaryKw: z.array(z.string()).describe("3–6 supporting keywords, lowercase"),
  searchIntent: z.string().describe(optionsHint(SEARCH_INTENTS)),
  audience: z.string().describe("Target audience in one short phrase"),
  competitors: z
    .array(z.string())
    .describe("3–5 real direct competitor domains (e.g. example.com) you are confident exist; fewer or [] if unsure"),
  contentStyle: z.string().describe(optionsHint(CONTENT_STYLE_OPTIONS)),
  contentTone: z.string().describe(optionsHint(CONTENT_TONE_OPTIONS)),
  contentLength: z.string().describe(optionsHint(CONTENT_LENGTH_OPTIONS)),
  pageTitle: z.string().describe("Recommended <title>, ≤ 60 characters, includes the primary keyword"),
  metaDesc: z.string().describe("Recommended meta description, 120–155 characters, with a CTA"),
  titleFormat: z.string().describe(optionsHint(TITLE_FORMAT_OPTIONS)),
  rendering: z.string().describe(optionsHint(RENDERING_OPTIONS)),
  structuredData: z.string().describe(optionsHint(STRUCTURED_DATA_OPTIONS)),
  robotsRules: z.string().describe('Short robots.txt guidance, e.g. "block /api/ and /admin/, allow all public pages"'),
  summary: z.string().describe("1–2 sentence plain-English summary of the site for the user"),
  keywordIdeas: z.array(z.string()).describe("5–8 keyword ideas, primary first"),
  extraIssues: z
    .array(z.string())
    .describe("0–3 additional concrete SEO issues visible in the provided page signals only (no guesses)"),
});

type AiOutput = z.infer<typeof aiSchema>;

function signalsForModel(site: FetchedSite, basic: BasicResult) {
  const s = site.signals;
  return {
    url: site.url,
    domain: site.domain,
    title: s.title,
    metaDescription: s.metaDescription,
    canonical: s.canonical,
    robotsMeta: s.robotsMeta,
    lang: s.lang,
    openGraph: s.og,
    twitter: s.twitter,
    h1: s.h1,
    h2: s.h2.slice(0, 12),
    h3: s.h3.slice(0, 10),
    jsonLdTypes: s.jsonLdTypes,
    internalLinks: s.internalLinks,
    externalLinks: s.externalLinks,
    images: s.images,
    imagesMissingAlt: s.imagesMissingAlt,
    wordCount: s.wordCount,
    detectedTech: s.detectedTech,
    hasRobotsTxt: s.robotsTxt,
    hasSitemapXml: s.sitemapXml,
    visibleTextExcerpt: s.textExcerpt.slice(0, 3_000),
    heuristicGuess: {
      pageType: basic.form.pageType,
      primaryKw: basic.form.primaryKw,
      techStack: basic.form.techStack === "custom" ? basic.form.customStack : basic.form.techStack,
    },
    issuesAlreadyFound: basic.insights.issues,
  };
}

const cleanList = (list: unknown, max: number, maxLen = 80): string[] =>
  Array.isArray(list)
    ? list
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim().replace(/\s+/g, " "))
        .filter((x) => x && x.length <= maxLen)
        .filter((x, i, arr) => arr.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i)
        .slice(0, max)
    : [];

const cleanText = (value: unknown, max: number, fallback: string) =>
  typeof value === "string" && value.trim() ? truncate(value.trim().replace(/\s+/g, " "), max) : fallback;

const ISSUE_TOPICS: Array<[string, RegExp]> = [
  ["structured-data", /json-?ld|structured data|schema/i],
  ["alt", /\balt\b/i],
  ["title", /<title>|\btitle (?:tag|is)\b|page title/i],
  ["meta-description", /meta description/i],
  ["h1", /\bh1\b/i],
  ["canonical", /canonical/i],
  ["sitemap", /sitemap/i],
  ["robots", /robots\.txt|noindex/i],
  ["open-graph", /open graph|\bog:/i],
  ["twitter", /twitter/i],
  ["lang", /\blang\b/i],
  ["viewport", /viewport/i],
  ["internal-links", /internal link/i],
  ["https", /served over http|\bhttps\b(?!:)/i],
  ["thin-content", /thin content|words of crawlable/i],
];

const issueTopics = (issue: string) => ISSUE_TOPICS.filter(([, re]) => re.test(issue)).map(([t]) => t);

function mergeAi(basic: BasicResult, ai: AiOutput, site: FetchedSite): SiteAnalysis {
  const b = basic.form;
  const form: FormState = { ...b };

  form.brandName = cleanText(ai.brandName, 60, b.brandName);
  form.projectDesc = cleanText(ai.projectDesc, 400, b.projectDesc);
  form.pageType = coerceOption(ai.pageType, PAGE_TYPES, b.pageType);
  if (!basic.detected.tech) {
    const tech = coerceOption(ai.techStack, TECH_OPTIONS, b.techStack);
    form.techStack = tech;
    form.customStack = tech === "custom" ? cleanText(ai.customStack, 120, b.customStack || "") : "";
    if (tech === "custom" && !form.customStack) {
      form.techStack = b.techStack;
      form.customStack = b.customStack;
    }
  }
  form.primaryKw = cleanText(ai.primaryKw, 80, b.primaryKw).toLowerCase();
  const secondary = cleanList(ai.secondaryKw, 6).map((k) => k.toLowerCase()).filter((k) => k !== form.primaryKw);
  form.secondaryKw = secondary.length ? secondary.join(", ") : b.secondaryKw;
  form.searchIntent = coerceOption(ai.searchIntent, SEARCH_INTENTS, b.searchIntent);
  form.audience = cleanText(ai.audience, 200, b.audience);
  const competitors = cleanList(ai.competitors, 5, 60)
    .map((c) => c.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, ""))
    .filter((c) => c && c.toLowerCase() !== site.domain.toLowerCase());
  form.competitors = competitors.join(", ");
  form.contentStyle = coerceOption(ai.contentStyle, CONTENT_STYLE_OPTIONS, b.contentStyle);
  form.contentTone = coerceOption(ai.contentTone, CONTENT_TONE_OPTIONS, b.contentTone);
  form.contentLength = coerceOption(ai.contentLength, CONTENT_LENGTH_OPTIONS, b.contentLength);
  form.pageTitle = cleanText(ai.pageTitle, 70, b.pageTitle);
  form.metaDesc = cleanText(ai.metaDesc, 170, b.metaDesc);
  form.titleFormat = coerceOption(ai.titleFormat, TITLE_FORMAT_OPTIONS, b.titleFormat);
  form.rendering = coerceOption(ai.rendering, RENDERING_OPTIONS, b.rendering);
  form.structuredData = coerceOption(ai.structuredData, STRUCTURED_DATA_OPTIONS, b.structuredData);
  form.robotsRules = cleanText(ai.robotsRules, 200, b.robotsRules);
  // Detected from headers/HTML beats model guesses for these.
  form.cdn = b.cdn;
  form.analytics = b.analytics;

  const keywords = cleanList([form.primaryKw, ...cleanList(ai.keywordIdeas, 8).map((k) => k.toLowerCase()), ...secondary], 8);
  // The model often restates issues we already found; keep only new topics.
  const knownTopics = new Set(basic.insights.issues.flatMap(issueTopics));
  const extraIssues = cleanList(ai.extraIssues, 3, 200).filter((issue) => {
    const topics = issueTopics(issue);
    return !topics.some((t) => knownTopics.has(t));
  });
  const issues = [...basic.insights.issues, ...extraIssues].slice(0, MAX_ISSUES);

  return {
    form,
    insights: {
      summary: cleanText(ai.summary, 300, basic.insights.summary),
      detectedTech: basic.insights.detectedTech,
      competitors,
      keywords: keywords.length ? keywords : basic.insights.keywords,
      issues,
    },
    source: "ai",
  };
}

// The provider warns on every call that the JSON schema goes in the system
// message (expected for DeepSeek's chat endpoint); keep server logs quiet.
(globalThis as { AI_SDK_LOG_WARNINGS?: boolean }).AI_SDK_LOG_WARNINGS = false;

const SYSTEM_PROMPT = [
  "You are a senior SEO strategist. You receive signals extracted from one web page (title, meta tags, headings, visible text, link counts, detected tech) and must fill in an SEO brief for it.",
  "There is no web search: base page facts only on the provided signals. For competitors and keyword angles you may use your own knowledge of the market.",
  "Rules: competitors must be real, well-known businesses in the same space as domains (example.com), never the site's own domain; return fewer (or none) rather than guessing. Keywords lowercase.",
  "For every field described as 'One of exactly', copy one option verbatim. Base issues only on the provided signals. Never invent facts about the business.",
  "extraIssues must be NEW, concrete problems not already covered by issuesAlreadyFound; skip weak or speculative ones (return [] if none). Do not comment on dates.",
  "Reply with a single JSON object only.",
].join("\n");

/** Pulls the first {...} block out of model text and validates it leniently. */
function salvageJson(text: string | undefined): Partial<AiOutput> | null {
  if (!text) return null;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = aiSchema.partial().safeParse(JSON.parse(text.slice(start, end + 1)));
    if (!parsed.success) return null;
    // Only worth using if the core fields came through.
    return parsed.data.brandName && parsed.data.primaryKw ? parsed.data : null;
  } catch {
    return null;
  }
}

async function aiAnalysis(site: FetchedSite, basic: BasicResult): Promise<SiteAnalysis> {
  const modelId = process.env.DEEPSEEK_MODEL?.trim() || DEFAULT_DEEPSEEK_MODEL;
  const deepseek = createDeepSeek({ apiKey: process.env.DEEPSEEK_API_KEY?.trim() });
  const started = Date.now();

  let output: Partial<AiOutput>;
  try {
    // Chat endpoint: the provider sends response_format json_object and puts
    // the JSON schema in the system message; the SDK then validates with zod.
    const result = await generateText({
      model: deepseek.chat(modelId),
      timeout: AI_TIMEOUT_MS,
      abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS + 1_000),
      maxRetries: 1,
      temperature: 0.2,
      maxOutputTokens: 2_000,
      // Thinking mode (on by default for V4) is slow and not needed here.
      providerOptions: { deepseek: { thinking: { type: "disabled" } } },
      output: Output.object({ schema: aiSchema }),
      system: SYSTEM_PROMPT,
      prompt: `Today's date: ${new Date().toISOString().slice(0, 10)}\nPage signals (JSON):\n${JSON.stringify(signalsForModel(site, basic))}`,
    });
    output = result.output;
  } catch (err) {
    // Valid JSON that misses a field or two is still usable; anything else
    // (network, timeout, auth, garbage) falls back to basic mode upstream.
    const salvaged = NoObjectGeneratedError.isInstance(err) ? salvageJson(err.text) : null;
    if (!salvaged) throw err;
    console.warn("[siteAnalyzer] AI output failed strict validation; using the salvaged partial object.");
    output = salvaged;
  }

  console.info(`[siteAnalyzer] AI analysis via deepseek/${modelId} in ${Date.now() - started}ms`);
  return mergeAi(basic, output as AiOutput, site);
}

/* ------------------------------------------------------------------------ */
/* Entry point                                                               */
/* ------------------------------------------------------------------------ */

export async function analyzeSite(site: FetchedSite): Promise<SiteAnalysis> {
  const basic = basicAnalysis(site);
  const result: SiteAnalysis = { form: basic.form, insights: basic.insights, source: "basic" };
  if (!isAiConfigured()) return result;

  try {
    return await aiAnalysis(site, basic);
  } catch (err) {
    console.error("[siteAnalyzer] AI analysis failed, using basic mode:", err instanceof Error ? err.message : err);
    return result;
  }
}
