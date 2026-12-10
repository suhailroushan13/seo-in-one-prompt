/**
 * SSRF-safe page fetcher and lightweight HTML signal extractor.
 *
 * Every connection goes through a custom DNS `lookup` that resolves the host,
 * rejects private / loopback / link-local / metadata ranges and pins the socket
 * to the validated address, so DNS rebinding between "check" and "connect" is
 * not possible. Redirects are followed manually and re-validated on each hop.
 */
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { lookup as dnsLookup } from "node:dns/promises";
import type { LookupFunction } from "node:net";
import type { Readable } from "node:stream";

export const USER_AGENT = "Mozilla/5.0 (compatible; SEOPromptBot/1.0)";

const PAGE_TIMEOUT_MS = 8_000;
const AUX_TIMEOUT_MS = 3_000;
const MAX_PAGE_BYTES = 1_500_000;
const MAX_AUX_BYTES = 64_000;
const MAX_REDIRECTS = 4;
/** Meta-refresh hops followed (they also count toward MAX_REDIRECTS). */
const MAX_META_REFRESH = 2;
/** A page with more visible words than this is real content, not a redirect stub. */
const META_REFRESH_MAX_WORDS = 40;
const MAX_URL_LENGTH = 2_048;

export class SiteFetchError extends Error {
  constructor(
    message: string,
    /** 400 = bad / disallowed URL, 422 = could not fetch a usable page. */
    public readonly status: 400 | 422
  ) {
    super(message);
    this.name = "SiteFetchError";
  }
}

/* ------------------------------------------------------------------------ */
/* URL normalization                                                         */
/* ------------------------------------------------------------------------ */

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".intranet",
  ".lan",
  ".home",
  ".corp",
  ".localdomain",
];

/**
 * Accepts "example.com", "https://example.com/page" etc. Throws a 400
 * `SiteFetchError` for anything that is not a public http(s) URL on 80/443.
 */
export function normalizeUrl(input: string): URL {
  const raw = (input ?? "").trim();
  if (!raw) throw new SiteFetchError("Enter your website URL.", 400);
  if (raw.length > MAX_URL_LENGTH) throw new SiteFetchError("That URL is too long.", 400);

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw);
  if (!hasScheme && /^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[^:/]+:\d+/.test(raw)) {
    // e.g. "javascript:alert(1)", "file:/etc/passwd"
    throw new SiteFetchError("Only http and https URLs are supported.", 400);
  }

  let url: URL;
  try {
    url = new URL(hasScheme ? raw : `https://${raw}`);
  } catch {
    throw new SiteFetchError("That doesn't look like a valid URL.", 400);
  }

  validateUrl(url);
  url.hash = "";
  url.hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  return url;
}

function validateUrl(url: URL): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SiteFetchError("Only http and https URLs are supported.", 400);
  }
  if (url.username || url.password) {
    throw new SiteFetchError("URLs with credentials are not supported.", 400);
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new SiteFetchError("Only standard web ports (80/443) are supported.", 400);
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const bare = host.replace(/^\[|\]$/g, "");
  if (!host) throw new SiteFetchError("That doesn't look like a valid URL.", 400);

  if (net.isIP(bare)) {
    if (isBlockedAddress(bare)) {
      throw new SiteFetchError("That address is not publicly reachable.", 400);
    }
    return;
  }

  if (
    host === "localhost" ||
    BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix)) ||
    !host.includes(".")
  ) {
    throw new SiteFetchError("That address is not publicly reachable.", 400);
  }
  if (!/^[a-z0-9.-]+$/.test(host) || host.split(".").some((label) => !label || label.length > 63)) {
    throw new SiteFetchError("That doesn't look like a valid domain.", 400);
  }
}

/* ------------------------------------------------------------------------ */
/* IP range checks                                                           */
/* ------------------------------------------------------------------------ */

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    value = value * 256 + n;
  }
  return value;
}

const IPV4_BLOCKED: Array<[string, number]> = [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local + cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // TEST-NET-1
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24], // TEST-NET-3
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast
];

function isBlockedIPv4(ip: string): boolean {
  const value = ipv4ToInt(ip);
  if (value === null) return true;
  return IPV4_BLOCKED.some(([base, bits]) => {
    const baseInt = ipv4ToInt(base) as number;
    const size = 2 ** (32 - bits);
    return value >= baseInt && value < baseInt + size;
  });
}

/** Expands an IPv6 address into 8 16-bit groups. */
function expandIPv6(ip: string): number[] | null {
  let address = ip.toLowerCase();
  const zone = address.indexOf("%");
  if (zone !== -1) address = address.slice(0, zone);

  // Trailing embedded IPv4 (e.g. ::ffff:1.2.3.4)
  const v4Match = address.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4Match) {
    const v4 = ipv4ToInt(v4Match[1]);
    if (v4 === null) return null;
    const hi = Math.floor(v4 / 65536).toString(16);
    const lo = (v4 % 65536).toString(16);
    address = `${address.slice(0, -v4Match[1].length)}${hi}:${lo}`;
  }

  const halves = address.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 && missing !== 0) return null;
  if (missing < 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  if (groups.length !== 8) return null;
  const parsed = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return parsed.some((n) => Number.isNaN(n)) ? null : parsed;
}

function isBlockedIPv6(ip: string): boolean {
  const g = expandIPv6(ip);
  if (!g) return true;
  const allZeroPrefix = (n: number) => g.slice(0, n).every((x) => x === 0);

  if (g.every((x) => x === 0)) return true; // ::
  if (allZeroPrefix(7) && g[7] === 1) return true; // ::1
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local (deprecated)
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true; // discard-only 100::/64

  const embeddedV4 = `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
  // IPv4-mapped ::ffff:0:0/96 and IPv4-compatible ::/96
  if (allZeroPrefix(5) && (g[5] === 0xffff || g[5] === 0)) return isBlockedIPv4(embeddedV4);
  // NAT64 64:ff9b::/96
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) {
    return isBlockedIPv4(embeddedV4);
  }
  // 6to4 2002::/16 embeds an IPv4 in groups 1–2
  if (g[0] === 0x2002) {
    return isBlockedIPv4(`${g[1] >> 8}.${g[1] & 255}.${g[2] >> 8}.${g[2] & 255}`);
  }
  return false;
}

export function isBlockedAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isBlockedIPv4(ip);
  if (family === 6) return isBlockedIPv6(ip);
  return true;
}

const IS_WORKERS =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/**
 * DNS lookup used for every outbound socket: resolves all records and refuses
 * to connect if ANY of them is non-public.
 */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  const wantAll = typeof options === "object" && options !== null && options.all === true;
  const family =
    typeof options === "number"
      ? options
      : typeof options === "object" && options !== null && typeof options.family === "number"
        ? options.family
        : 0;

  dnsLookup(hostname, { all: true, family: family === 4 || family === 6 ? family : 0 })
    .then((records) => {
      if (!records.length) {
        callback(Object.assign(new Error(`ENOTFOUND ${hostname}`), { code: "ENOTFOUND" }), "", 4);
        return;
      }
      const blocked = records.find((r) => isBlockedAddress(r.address));
      if (blocked) {
        callback(
          Object.assign(new Error(`Blocked non-public address for ${hostname}`), {
            code: "EBLOCKED",
          }),
          "",
          4
        );
        return;
      }
      if (wantAll) {
        (callback as unknown as (err: null, addresses: { address: string; family: number }[]) => void)(
          null,
          records.map((r) => ({ address: r.address, family: r.family }))
        );
      } else {
        callback(null, records[0].address, records[0].family);
      }
    })
    .catch((err: NodeJS.ErrnoException) => callback(err, "", 4));
};

/** Pre-flight check so blocked hosts fail fast with a clear 400. */
async function assertPublicHost(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) {
    if (isBlockedAddress(host)) {
      throw new SiteFetchError("That address is not publicly reachable.", 400);
    }
    return;
  }
  let records: { address: string }[];
  try {
    records = await dnsLookup(host, { all: true });
  } catch {
    throw new SiteFetchError(`We couldn't find ${host}. Check the domain and try again.`, 422);
  }
  if (!records.length) {
    throw new SiteFetchError(`We couldn't find ${host}. Check the domain and try again.`, 422);
  }
  if (records.some((r) => isBlockedAddress(r.address))) {
    throw new SiteFetchError("That address is not publicly reachable.", 400);
  }
}

/* ------------------------------------------------------------------------ */
/* Low-level request                                                         */
/* ------------------------------------------------------------------------ */

interface RawResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  truncated: boolean;
}

function requestOnce(
  url: URL,
  { method, maxBytes, deadline }: { method: "GET" | "HEAD"; maxBytes: number; deadline: number }
): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      reject(new SiteFetchError("The site took too long to respond.", 422));
      return;
    }

    const client = url.protocol === "https:" ? https : http;
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const req = client.request(
      url,
      {
        method,
        // workerd's node:http has no `lookup` option (ERR_OPTION_NOT_IMPLEMENTED).
        // Workers can't open sockets to private/loopback/metadata ranges anyway,
        // and assertPublicHost still pre-checks every hop there.
        ...(IS_WORKERS ? {} : { lookup: safeLookup }),
        agent: false,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5",
          "Accept-Language": "en-US,en;q=0.9",
          "Accept-Encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase().trim();
        let stream: Readable = res;
        if (method === "GET" && !(status >= 300 && status < 400)) {
          if (encoding === "gzip" || encoding === "x-gzip") stream = res.pipe(zlib.createGunzip());
          else if (encoding === "deflate") stream = res.pipe(zlib.createInflate());
          else if (encoding === "br") stream = res.pipe(zlib.createBrotliDecompress());
        }

        if (method === "HEAD" || (status >= 300 && status < 400)) {
          res.resume();
          finish(() => resolve({ status, headers: res.headers, body: Buffer.alloc(0), truncated: false }));
          req.destroy();
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;
        stream.on("data", (chunk: Buffer) => {
          if (settled) return;
          const room = maxBytes - size;
          if (chunk.length >= room) {
            chunks.push(chunk.subarray(0, Math.max(0, room)));
            size = maxBytes;
            truncated = true;
            finish(() => resolve({ status, headers: res.headers, body: Buffer.concat(chunks), truncated }));
            req.destroy();
            return;
          }
          chunks.push(chunk);
          size += chunk.length;
        });
        stream.on("end", () =>
          finish(() => resolve({ status, headers: res.headers, body: Buffer.concat(chunks), truncated }))
        );
        stream.on("error", (err) => {
          // A cut-off compressed stream still leaves usable HTML behind.
          if (size > 0) {
            finish(() => resolve({ status, headers: res.headers, body: Buffer.concat(chunks), truncated: true }));
          } else {
            finish(() => reject(err));
          }
        });
      }
    );

    const timer = setTimeout(() => {
      finish(() => reject(new SiteFetchError("The site took too long to respond.", 422)));
      req.destroy();
    }, remaining);

    req.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "EBLOCKED") {
        finish(() => reject(new SiteFetchError("That address is not publicly reachable.", 400)));
      } else {
        finish(() => reject(err));
      }
    });
    req.end();
  });
}

interface FollowedResponse extends RawResponse {
  finalUrl: URL;
}

async function requestFollowing(
  start: URL,
  opts: { method: "GET" | "HEAD"; maxBytes: number; timeoutMs: number; followMetaRefresh?: boolean }
): Promise<FollowedResponse> {
  const deadline = Date.now() + opts.timeoutMs;
  let current = start;
  let metaHops = 0;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let res: RawResponse;
    try {
      // Every hop is re-validated: scheme, port, credentials, hostname and the
      // resolved IPs (pre-flight here, and again in safeLookup at connect time).
      validateUrl(current);
      await assertPublicHost(current);
      res = await requestOnce(current, { method: opts.method, maxBytes: opts.maxBytes, deadline });
    } catch (err) {
      // The user's URL was fine; the site sent us somewhere we won't go.
      if (hop > 0 && err instanceof SiteFetchError && err.status === 400) {
        throw new SiteFetchError("The site redirected to an address we can't fetch.", 422);
      }
      throw err;
    }
    const location = res.headers.location;
    if (res.status >= 300 && res.status < 400 && location) {
      let next: URL;
      try {
        next = new URL(Array.isArray(location) ? location[0] : location, current);
      } catch {
        throw new SiteFetchError("The site sent an invalid redirect.", 422);
      }
      next.hash = "";
      current = next;
      continue;
    }
    // HTML redirect stubs (<meta http-equiv="refresh">) take the same
    // re-validated hop path as HTTP redirects above.
    if (opts.followMetaRefresh && metaHops < MAX_META_REFRESH && res.status >= 200 && res.status < 300) {
      const contentType = headerValue(res.headers, "content-type").toLowerCase();
      const next = /text\/html|application\/xhtml\+xml/.test(contentType)
        ? metaRefreshTarget(decodeBody(res.body, contentType), current)
        : null;
      if (next) {
        metaHops += 1;
        current = next;
        continue;
      }
    }
    return { ...res, finalUrl: current };
  }
  throw new SiteFetchError("The site redirected too many times.", 422);
}

/* ------------------------------------------------------------------------ */
/* HTML helpers                                                              */
/* ------------------------------------------------------------------------ */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  middot: "·",
  bull: "•",
  copy: "©",
  reg: "®",
  trade: "™",
  raquo: "»",
  laquo: "«",
  verbar: "|",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code =
        entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

const clean = (text: string) => decodeEntities(text.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][a-zA-Z0-9_:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const inner = tag.replace(/^<\s*[a-zA-Z0-9-]+/, "").replace(/\/?>$/, "");
  let m: RegExpExecArray | null;
  while ((m = re.exec(inner))) {
    const name = m[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

function findTags(html: string, tagName: string): Record<string, string>[] {
  const re = new RegExp(`<${tagName}\\b[^>]*>`, "gi");
  return (html.match(re) ?? []).map(parseAttributes);
}

/**
 * Target of a `<meta http-equiv="refresh" content="N;url=…">` redirect stub,
 * or null when there is none or the page has real content of its own.
 */
export function metaRefreshTarget(html: string, base: URL): URL | null {
  const scope = html
    .slice(0, 50_000)
    .replace(/<(script|style|noscript|template|svg|iframe)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const refresh = findTags(scope, "meta").find((m) => (m["http-equiv"] ?? "").trim().toLowerCase() === "refresh");
  const match = /^\s*[\d.]+\s*[;,\s]\s*(?:url\s*=\s*)?(.+)$/i.exec(refresh?.content ?? "");
  if (!match) return null;

  let raw = match[1].trim();
  if (raw[0] === '"' || raw[0] === "'") {
    const end = raw.indexOf(raw[0], 1);
    raw = raw.slice(1, end === -1 ? undefined : end).trim();
  }
  if (!raw) return null;

  const text = clean(scope.replace(/<head\b[\s\S]*?<\/head\s*>/i, " ").replace(/<title\b[\s\S]*?<\/title\s*>/gi, " "));
  if (text && text.split(/\s+/).length > META_REFRESH_MAX_WORDS) return null;

  let next: URL;
  try {
    next = new URL(raw, base);
  } catch {
    return null;
  }
  next.hash = "";
  const here = new URL(base);
  here.hash = "";
  return next.href === here.href ? null : next;
}

function findElements(html: string, tagName: string, limit: number): string[] {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)</${tagName}\\s*>`, "gi");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && out.length < limit) {
    const text = clean(m[1]).slice(0, 200);
    if (text) out.push(text);
  }
  return out;
}

function countElements(html: string, tagName: string): number {
  return (html.match(new RegExp(`<${tagName}\\b`, "gi")) ?? []).length;
}

function collectJsonLdTypes(value: unknown, out: Set<string>, depth = 0): void {
  if (!value || depth > 6 || out.size > 20) return;
  if (Array.isArray(value)) {
    value.forEach((v) => collectJsonLdTypes(v, out, depth + 1));
    return;
  }
  if (typeof value !== "object") return;
  const obj = value as Record<string, unknown>;
  const type = obj["@type"];
  if (typeof type === "string") out.add(type);
  else if (Array.isArray(type)) type.forEach((t) => typeof t === "string" && out.add(t));
  for (const key of Object.keys(obj)) {
    if (key !== "@type" && key !== "@context") collectJsonLdTypes(obj[key], out, depth + 1);
  }
}

const sameSite = (a: string, b: string) => a.replace(/^www\./, "") === b.replace(/^www\./, "");

/* ------------------------------------------------------------------------ */
/* Signals                                                                   */
/* ------------------------------------------------------------------------ */

export interface PageSignals {
  finalUrl: string;
  status: number;
  https: boolean;
  title: string;
  metaDescription: string;
  metaKeywords: string;
  canonical: string;
  robotsMeta: string;
  viewport: boolean;
  favicon: boolean;
  lang: string;
  og: Record<string, string>;
  twitter: Record<string, string>;
  h1: string[];
  h2: string[];
  h3: string[];
  h1Count: number;
  jsonLdTypes: string[];
  internalLinks: number;
  externalLinks: number;
  images: number;
  imagesMissingAlt: number;
  hreflangCount: number;
  /** Page advertises an RSS / Atom feed (strong blog signal). */
  hasFeed: boolean;
  textExcerpt: string;
  wordCount: number;
  detectedTech: string[];
  /** Raw hints the analyzer uses to map onto FormState options. */
  hints: {
    nextAppRouter: boolean;
    nextPagesRouter: boolean;
    spaShell: boolean;
    cacheHit: boolean;
    noStore: boolean;
    analytics: string[];
  };
  robotsTxt: boolean;
  robotsTxtSitemaps: string[];
  sitemapXml: boolean;
  truncated: boolean;
}

export interface FetchedSite {
  /** Normalized requested URL (cache key). */
  requestedUrl: string;
  /** URL after redirects. */
  url: string;
  domain: string;
  signals: PageSignals;
}

function headerValue(headers: http.IncomingHttpHeaders, name: string): string {
  const v = headers[name];
  return (Array.isArray(v) ? v.join(", ") : v ?? "").toString();
}

function detectTech(html: string, headers: http.IncomingHttpHeaders, generator: string, host: string) {
  const tech: string[] = [];
  const add = (name: string) => {
    if (!tech.includes(name)) tech.push(name);
  };
  const has = (re: RegExp) => re.test(html);

  const gen = generator.toLowerCase();
  const nextPagesRouter = has(/id=["']__NEXT_DATA__["']/);
  const nextAppRouter = has(/self\.__next_f\b/);
  // Assets may live on a CDN host ("https://static.example.com/web/_next/static/…").
  if (nextPagesRouter || nextAppRouter || has(/\/_next\/static\/(?:chunks|css|media)\//)) add("Next.js");
  if (has(/window\.__NUXT__|["']\/_nuxt\//) || gen.includes("nuxt")) add("Nuxt");
  if (has(/__remixContext|__remixManifest/)) add("Remix");
  if (has(/__reactRouterContext/)) add("React Router");
  if (has(/__sveltekit|\/_app\/immutable\//)) add("SvelteKit");
  if (has(/<astro-island|data-astro-cid|["']\/_astro\//) || gen.includes("astro")) add("Astro");
  if (has(/id=["']___gatsby["']/) || gen.includes("gatsby")) add("Gatsby");
  if (has(/wp-content\/|wp-includes\//) || gen.includes("wordpress")) add("WordPress");
  if (has(/cdn\.shopify\.com|Shopify\.theme/)) add("Shopify");
  if (has(/data-wf-page|data-wf-site|website-files\.com|webflow\.js/) || gen.includes("webflow")) add("Webflow");
  if (has(/framerusercontent\.com|data-framer-/) || gen.includes("framer")) add("Framer");
  if (has(/static\d?\.squarespace\.com/) || gen.includes("squarespace")) add("Squarespace");
  if (has(/static\.parastorage\.com|static\.wixstatic\.com/) || gen.includes("wix")) add("Wix");
  if (gen.includes("ghost")) add("Ghost");
  if (gen.includes("hugo")) add("Hugo");
  if (gen.includes("docusaurus") || has(/__docusaurus/)) add("Docusaurus");
  if (gen.includes("jekyll")) add("Jekyll");
  if (has(/\sng-version=["']/)) add("Angular");
  if (has(/\sdata-v-[0-9a-f]{6,}/) && !tech.includes("Nuxt")) add("Vue");
  if (has(/\/@vite\/client|<script[^>]+type=["']module["'][^>]+src=["']\/assets\/index-[\w-]+\.js/)) add("Vite");

  const poweredBy = headerValue(headers, "x-powered-by");
  if (/next\.js/i.test(poweredBy)) add("Next.js");
  if (/express/i.test(poweredBy)) add("Express");
  if (/php/i.test(poweredBy)) add("PHP");
  if (/asp\.net/i.test(poweredBy)) add("ASP.NET");

  // Tailwind: CSS variable prefix or several distinctive utility classes.
  const twHits = [
    /--tw-[a-z]/,
    /class=["'][^"']*\b(?:sm|md|lg|xl):[a-z]/,
    /class=["'][^"']*\b(?:px|py|mx|my|pt|pb|gap)-\d/,
    /class=["'][^"']*\bbg-[a-z]+-\d{2,3}\b/,
    /class=["'][^"']*\btext-(?:xs|sm|base|lg|xl|2xl|3xl)\b/,
    /class=["'][^"']*\brounded-(?:sm|md|lg|xl|2xl|full)\b/,
  ].filter((re) => re.test(html)).length;
  if (twHits >= 3) add("Tailwind CSS");

  const server = headerValue(headers, "server").toLowerCase();
  if (headers["x-vercel-id"] || headers["x-vercel-cache"] || server.includes("vercel")) add("Vercel");
  if (headers["x-nf-request-id"] || server.includes("netlify")) add("Netlify");
  if (headers["cf-ray"] || server.includes("cloudflare")) add("Cloudflare");
  if (headers["x-amz-cf-id"] || /cloudfront/i.test(headerValue(headers, "via"))) add("AWS CloudFront");
  if (host.endsWith(".github.io") || (server === "github.com" && !/(^|\.)github\.com$/.test(host))) {
    add("GitHub Pages");
  }
  if (headers["fly-request-id"]) add("Fly.io");
  if (server.includes("nginx")) add("nginx");

  const analytics: string[] = [];
  if (has(/googletagmanager\.com\/gtag|google-analytics\.com|gtag\(/)) analytics.push("Google Analytics");
  if (has(/plausible\.io\/js/)) analytics.push("Plausible");
  if (has(/\/_vercel\/insights|va\.vercel-scripts\.com|@vercel\/analytics/)) analytics.push("Vercel Analytics");
  if (has(/posthog\.init\(|[a-z]+\.i\.posthog\.com|app\.posthog\.com|posthog-js/)) analytics.push("PostHog");
  analytics.forEach(add);

  const cacheHeader = `${headerValue(headers, "x-vercel-cache")} ${headerValue(headers, "x-nextjs-cache")} ${headerValue(headers, "cf-cache-status")}`.toUpperCase();
  const cacheControl = headerValue(headers, "cache-control").toLowerCase();

  return {
    tech: tech.slice(0, 12),
    hints: {
      nextAppRouter,
      nextPagesRouter,
      spaShell: false,
      cacheHit: /HIT|STALE|PRERENDER/.test(cacheHeader),
      noStore: /no-store|private/.test(cacheControl),
      analytics,
    },
  };
}

async function probeAux(origin: string, path: string): Promise<{ ok: boolean; body: string }> {
  try {
    const res = await requestFollowing(new URL(path, origin), {
      method: "GET",
      maxBytes: MAX_AUX_BYTES,
      timeoutMs: AUX_TIMEOUT_MS,
    });
    if (res.status !== 200) return { ok: false, body: "" };
    return { ok: true, body: res.body.toString("utf8") };
  } catch {
    return { ok: false, body: "" };
  }
}

function decodeBody(body: Buffer, contentType: string): string {
  const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1]?.toLowerCase();
  if (charset && charset !== "utf-8" && charset !== "utf8") {
    try {
      return new TextDecoder(charset).decode(body);
    } catch {
      /* fall through */
    }
  }
  return body.toString("utf8");
}

export function extractSignals(
  html: string,
  { finalUrl, headers, status, truncated }: { finalUrl: URL; headers: http.IncomingHttpHeaders; status: number; truncated: boolean }
): PageSignals {
  const headMatch = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  const head = headMatch ? headMatch[1] : html.slice(0, 200_000);
  // Streaming frameworks (e.g. Next.js App Router) may emit <meta>/<link> in
  // <body>, so scan head first, then the rest; first occurrence wins.
  const withoutSvg = html.replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, " ");
  const metaScope = headMatch ? `${head}\n${withoutSvg}` : withoutSvg;

  const metas = findTags(metaScope, "meta");
  const metaByName = (name: string) =>
    metas.find((m) => (m.name ?? m.property ?? "").toLowerCase() === name)?.content?.trim() ?? "";
  const og: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  for (const m of metas) {
    const key = (m.property ?? m.name ?? "").toLowerCase();
    if (!m.content) continue;
    if (key.startsWith("og:") && !(key in og)) og[key.slice(3)] = m.content.trim().slice(0, 500);
    if (key.startsWith("twitter:") && !(key in twitter)) twitter[key.slice(8)] = m.content.trim().slice(0, 500);
  }

  const links = findTags(metaScope, "link");
  const canonical = links.find((l) => (l.rel ?? "").toLowerCase().split(/\s+/).includes("canonical"))?.href ?? "";
  const favicon = links.some((l) => /(^|\s)(icon|shortcut icon|apple-touch-icon)(\s|$)/i.test(l.rel ?? ""));
  const hreflangCount = new Set(
    links.filter((l) => (l.rel ?? "").toLowerCase() === "alternate" && l.hreflang).map((l) => l.hreflang)
  ).size;

  const hasFeed = links.some(
    (l) =>
      (l.rel ?? "").toLowerCase().split(/\s+/).includes("alternate") &&
      /application\/(rss|atom)\+xml/i.test(l.type ?? "")
  );

  const htmlTag = /<html\b[^>]*>/i.exec(html)?.[0];
  const lang = htmlTag ? (parseAttributes(htmlTag).lang ?? "").trim() : "";

  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(head) ?? /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(withoutSvg);
  const title = titleMatch ? clean(titleMatch[1]).slice(0, 300) : "";

  // JSON-LD
  const jsonLdTypes = new Set<string>();
  const ldRe = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi;
  let ld: RegExpExecArray | null;
  while ((ld = ldRe.exec(html))) {
    try {
      collectJsonLdTypes(JSON.parse(ld[1].trim()), jsonLdTypes);
    } catch {
      /* invalid JSON-LD is ignored */
    }
  }

  // Body text without scripts/styles.
  const bodyHtml = (/<body\b[^>]*>([\s\S]*)<\/body\s*>/i.exec(html)?.[1] ?? html)
    .replace(/<(script|style|noscript|template|svg|iframe)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const visibleText = clean(bodyHtml);
  const wordCount = visibleText ? visibleText.split(/\s+/).length : 0;

  // Links
  const host = finalUrl.hostname;
  let internalLinks = 0;
  let externalLinks = 0;
  for (const a of findTags(bodyHtml, "a")) {
    const href = (a.href ?? "").trim();
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript|data):/i.test(href)) continue;
    try {
      const target = new URL(href, finalUrl);
      if (sameSite(target.hostname, host)) internalLinks += 1;
      else externalLinks += 1;
    } catch {
      /* ignore malformed */
    }
  }

  const imgs = findTags(bodyHtml, "img");
  const imagesMissingAlt = imgs.filter((img) => !("alt" in img)).length;

  const generator = metaByName("generator");
  const { tech, hints } = detectTech(html, headers, generator, host);
  if (generator && !tech.length) tech.push(generator.split(/[\s;]/)[0]);
  hints.spaShell =
    wordCount < 60 && /<div[^>]+id=["'](root|app|__next|___gatsby)["'][^>]*>\s*<\/div>/i.test(html);

  return {
    finalUrl: finalUrl.toString(),
    status,
    https: finalUrl.protocol === "https:",
    title,
    metaDescription: metaByName("description").slice(0, 500),
    metaKeywords: metaByName("keywords").slice(0, 300),
    canonical,
    robotsMeta: (metaByName("robots") || metaByName("googlebot")).toLowerCase(),
    viewport: !!metaByName("viewport"),
    favicon,
    lang,
    og,
    twitter,
    h1: findElements(bodyHtml, "h1", 5),
    h2: findElements(bodyHtml, "h2", 15),
    h3: findElements(bodyHtml, "h3", 15),
    h1Count: countElements(bodyHtml, "h1"),
    jsonLdTypes: Array.from(jsonLdTypes).slice(0, 15),
    internalLinks,
    externalLinks,
    images: imgs.length,
    imagesMissingAlt,
    hreflangCount,
    hasFeed,
    textExcerpt: visibleText.slice(0, 4_000),
    wordCount,
    detectedTech: tech,
    hints,
    robotsTxt: false,
    robotsTxtSitemaps: [],
    sitemapXml: false,
    truncated,
  };
}

/**
 * Fetches a public page and returns structured SEO signals.
 * Throws `SiteFetchError` (400 / 422) for disallowed or unusable targets.
 */
export async function fetchSite(input: string): Promise<FetchedSite> {
  const requested = normalizeUrl(input);

  let res: FollowedResponse;
  try {
    res = await requestFollowing(requested, {
      method: "GET",
      maxBytes: MAX_PAGE_BYTES,
      timeoutMs: PAGE_TIMEOUT_MS,
      followMetaRefresh: true,
    });
  } catch (err) {
    if (err instanceof SiteFetchError) throw err;
    const code = (err as NodeJS.ErrnoException)?.code ?? "";
    console.warn("[siteFetch] Request failed:", code || (err as Error)?.message);
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
      throw new SiteFetchError(`We couldn't find ${requested.hostname}. Check the domain and try again.`, 422);
    }
    throw new SiteFetchError("We couldn't reach that site. Check the URL and try again.", 422);
  }

  if (res.status >= 400) {
    throw new SiteFetchError(
      `The site responded with HTTP ${res.status}${res.status === 403 || res.status === 429 ? " (it may be blocking automated requests)" : ""}.`,
      422
    );
  }
  const contentType = headerValue(res.headers, "content-type").toLowerCase();
  if (!/text\/html|application\/xhtml\+xml/.test(contentType)) {
    throw new SiteFetchError("That URL doesn't return an HTML page.", 422);
  }

  const html = decodeBody(res.body, contentType);
  if (!/<html|<head|<body|<title/i.test(html.slice(0, 50_000))) {
    throw new SiteFetchError("That URL doesn't return an HTML page.", 422);
  }

  const signals = extractSignals(html, {
    finalUrl: res.finalUrl,
    headers: res.headers,
    status: res.status,
    truncated: res.truncated,
  });

  const origin = res.finalUrl.origin;
  const [robots, sitemap] = await Promise.all([probeAux(origin, "/robots.txt"), probeAux(origin, "/sitemap.xml")]);
  const robotsLooksReal = robots.ok && !/<html|<!doctype/i.test(robots.body.slice(0, 500));
  signals.robotsTxt = robotsLooksReal;
  signals.robotsTxtSitemaps = robotsLooksReal
    ? (robots.body.match(/^\s*sitemap:\s*(\S+)/gim) ?? [])
        .map((line) => line.replace(/^\s*sitemap:\s*/i, "").trim())
        .slice(0, 5)
    : [];
  signals.sitemapXml = sitemap.ok && /<(urlset|sitemapindex)\b/i.test(sitemap.body);

  return {
    requestedUrl: requested.toString(),
    url: res.finalUrl.toString(),
    domain: res.finalUrl.hostname.replace(/^www\./, ""),
    signals,
  };
}
