import type { FormState } from "./types";
import type { SiteInsights } from "./analysis";

function v(value: string | undefined, fallback: string): string {
  return (value ?? "").trim() || fallback;
}

/** Optional live-site context from the URL analysis. */
export interface PromptContext {
  /** The analyzed page URL. */
  url?: string;
  insights?: Partial<SiteInsights>;
}

function currentStateBlock(ctx: PromptContext | undefined): string {
  const insights = ctx?.insights;
  if (!insights) return "";
  const lines: string[] = [];
  const tech = (insights.detectedTech ?? []).filter(Boolean);
  const issues = (insights.issues ?? []).filter(Boolean);
  if (insights.summary?.trim()) lines.push(`Summary        : ${insights.summary.trim()}`);
  if (tech.length) lines.push(`Detected Tech  : ${tech.join(", ")}`);
  if (issues.length) {
    lines.push("Issues found on the live page (fix these first):");
    issues.forEach((issue) => lines.push(`- ${issue}`));
  }
  if (!lines.length) return "";
  const heading = ctx?.url ? `CURRENT STATE (live audit of ${ctx.url}):` : "CURRENT STATE (live audit):";
  return `\n\n${heading}\n${lines.join("\n")}`;
}

function keywordIdeasLine(ctx: PromptContext | undefined, primary: string): string {
  const ideas = (ctx?.insights?.keywords ?? [])
    .map((k) => k.trim())
    .filter((k) => k && k.toLowerCase() !== primary.toLowerCase());
  return ideas.length ? `\nKeyword Ideas    : ${ideas.join(", ")}` : "";
}

/**
 * Builds the full SEO prompt. `ctx` (live-site audit) is optional; without it
 * the output is identical to the original wizard-only prompt.
 */
export function buildPrompt(s: FormState, ctx?: PromptContext): string {
  const brand = v(s.brandName, "MyProject");
  const domain = v(s.domainName, "https://domain.com");
  const desc = v(s.projectDesc, "Not specified");
  const stack = s.techStack === "custom" ? v(s.customStack, "") : s.techStack;
  const primaryKwVal = v(s.primaryKw, "Not specified");
  const secondaryKwVal = v(s.secondaryKw, "Not specified");
  const audienceVal = v(s.audience, "Not specified");
  const competitorsVal = v(s.competitors, "Not specified");
  const pageTitleVal =
    v(s.pageTitle, "") || `${brand} | ${primaryKwVal}`;
  const metaDescVal =
    v(s.metaDesc, "") || `Describe ${brand} in 1 sentence with a CTA`;
  const ogImageVal = v(s.ogImage, "") || `${domain}/og-image.png`;
  const robotsVal =
    v(s.robotsRules, "") || "block /api/ and /admin/, allow all public pages";
  const slug =
    primaryKwVal !== "Not specified"
      ? primaryKwVal.toLowerCase().replace(/\s+/g, "-")
      : "main-topic";

  return `You are a world-class full-stack SEO engineer and Next.js expert. Implement a COMPLETE, production-ready SEO setup for the following project. Follow every instruction precisely.

==========================================
PROJECT OVERVIEW
==========================================
Brand Name     : ${brand}
Domain         : ${domain}
Project Type   : ${s.pageType}
Tech Stack     : ${stack}
Description    : ${desc}
Target Audience: ${audienceVal}
Content Style  : ${v(s.contentStyle, "Professional")}
Content Tone   : ${v(s.contentTone, "Authoritative")}
Content Length  : ${v(s.contentLength, "Medium")}${currentStateBlock(ctx)}

==========================================
1. SEO STRATEGY & KEYWORD MAPPING
==========================================
Primary Keyword  : ${primaryKwVal}
Secondary Keywords: ${secondaryKwVal}
Search Intent    : ${s.searchIntent}
Competitors      : ${competitorsVal}${keywordIdeasLine(ctx, primaryKwVal)}

Rules:
- Map exactly 1 primary keyword per page (zero keyword cannibalization).
- Use secondary keywords as LSI/supporting terms throughout the content and headings.
- Analyze what competitors${competitorsVal !== "Not specified" ? ` (${competitorsVal})` : ""} are doing right and outperform them.
- Plan content clusters: 1 pillar page + child pages under /blog/ or /guides/.
- Identify 2–3 pages that can win featured snippets (answer boxes). Use structured Q&A format there.
- Design a clean URL structure: /${slug}, /blog/[slug], /about, /contact.
- Use canonical URL: ${domain}/ (HTTPS only, no trailing slash variants).
- No duplicate content. Every page must have a unique angle.

==========================================
2. DOMAIN & BRANDING
==========================================
- Brand name "${brand}" used consistently across all pages, meta tags, OG tags, and JSON-LD.
- Preferred domain: ${domain} (HTTPS, canonical, no www unless chosen).
- Title format: ${s.titleFormat} — apply this format across ALL pages.
- Meta description tone: CTA-based, action-oriented, under 160 characters.
- No brand name casing variations — always "${brand}" exactly.

==========================================
3. TECHNICAL SEO SETUP
==========================================
Rendering       : ${s.rendering}
Sitemap         : ${s.sitemap}
Robots.txt      : ${robotsVal}
Structured Data : ${s.structuredData}
Image Format    : ${s.imageFormat}

Implement:
a) robots.txt — ${robotsVal}
b) sitemap.xml — ${s.sitemap}
c) Structured Data — add JSON-LD for ${s.structuredData}
d) Canonical tag on EVERY page
e) HTTPS enforced.

==========================================
4. HTML & META TAGS
==========================================
<title>${pageTitleVal}</title>
<meta name="description" content="${metaDescVal}" />
<meta name="author" content="${brand}" />
<link rel="author" href="${domain}" />
OG/Twitter: title, description, image (${ogImageVal}), url ${domain}
Favicon and manifest. JSON-LD WebSite schema.

==========================================
5. FAVICON & ASSETS
==========================================
Include standard favicon and PWA assets. Set cache headers for icons.

==========================================
6. PERFORMANCE & CORE WEB VITALS
==========================================
Target: ${s.loadTarget}. CDN: ${s.cdn}. Image format: ${s.imageFormat}.
LCP < 2.5s, INP < 200ms, CLS < 0.1.

==========================================
7. NEXT.JS / FRAMEWORK-SPECIFIC SEO
==========================================
Use Metadata API. ${s.rendering}. Dynamic sitemap. next/image. BreadcrumbList on interior pages.

==========================================
8. UX & NAVIGATION
==========================================
Mobile-first. Navigation depth ≤ 3. Internal linking. Breadcrumbs. WCAG AA. Set up ${s.analytics}.

==========================================
9. ANALYTICS & TRACKING
==========================================
Set up ${s.analytics}. Submit sitemap to Search Console. Verify domain.

==========================================
10. CONTENT CLUSTER PLAN
==========================================
Pillar: "${primaryKwVal}" at ${domain}/
Child pages under /blog/ linking back to pillar.

${s.extraNotes ? `\n\nSPECIAL REQUIREMENTS:\n${s.extraNotes}` : ""}`;
}
