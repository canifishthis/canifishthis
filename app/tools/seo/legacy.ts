/**
 * The v1 site's indexed URLs (`/waterbody/<watershed code or lake key>/`, 19,331 of them in Search Console's eyes) keep working:
 * each is ONE 301 to the best page of today's site, never a chain and never a 404.
 *
 *   water  - an item holding that code has a water page                     -> /water/<slug>
 *   region - none does (no rules today, or only a parent code is known)     -> /region/<n>
 *   home   - the code is unknown and names no region                        -> /
 *
 * `app/seo/legacy-crosswalk.json` (made by legacy-crosswalk.mjs from the registry) says which items hold each code; the slug
 * map says where an item lives. The pure `legacyRedirect` is what the edge worker (generated below) does, so a test holds
 * the shipped worker to the same answers.
 */
import { esc } from "./html";

export type Crosswalk = Readonly<Record<string, readonly string[] | string | null>>;
export interface LegacyBuilt {
  /** "/waterbody/<id>" -> target path */
  readonly map: Readonly<Record<string, string>>;
  readonly counts: { readonly water: number; readonly region: number; readonly home: number };
}

export function legacyRedirects(cw: Crosswalk, pathOfItem: ReadonlyMap<string, string>, regions: ReadonlySet<number>): LegacyBuilt {
  const map: Record<string, string> = {};
  const counts = { water: 0, region: 0, home: 0 };
  for (const [old, v] of Object.entries(cw)) {
    const cands = typeof v === "string" ? [`r${v}`] : (v ?? []);
    const page = cands.map((c) => pathOfItem.get(c)).find((p) => p !== undefined);
    const region = cands.flatMap((c) => /^r(\d+)$/.test(c) ? [Number(c.slice(1))] : []).find((r) => regions.has(r));
    const to = page ?? (region !== undefined ? `/region/${region}` : "/");
    counts[page ? "water" : region !== undefined ? "region" : "home"]++;
    map[`/waterbody/${old}`] = to;
  }
  return { map, counts };
}

/** The list of the v1 addresses, for a search engine to visit again: outside `sitemap.xml` and robots.txt, the owner sends it in by hand. */
export const OLD_ADDRESSES_FILE = "sitemap-old-addresses.xml";

/**
 * (T1152, owner 2027-01-02 "Yes, add the list") Google still held about 5,000 v1 addresses six weeks after the move, unvisited since, beside the
 * water's page of today. Its guide to moving pages says to send a sitemap of the OLD addresses too, so that it visits each and finds the 301. Each
 * is written as v1 served it, with the slash at its end: that is the address Google holds. At most 50,000 fit one file.
 */
export function oldAddresses(map: Readonly<Record<string, string>>, origin: string): string {
  const paths = Object.keys(map).sort();
  if (paths.length > 50_000) throw new Error(`${OLD_ADDRESSES_FILE}: ${paths.length} addresses, a sitemap holds 50,000`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) =>
    `<url><loc>${esc(origin)}${esc(encodeURI(p))}/</loc></url>`).join("")}</urlset>\n`;
}

/** The 301 for a request path, or null when it is not a v1 path. Trailing slash and %-escapes are tolerated. */
export function legacyRedirect(map: Readonly<Record<string, string>>, pathname: string): { status: 301; to: string } | null {
  let p = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  try { p = decodeURI(p); } catch { /* keep it as sent */ }
  const to = Object.hasOwn(map, p) ? map[p] : undefined;
  return to === undefined ? null : { status: 301, to };
}

/**
 * The edge worker (Cloudflare Workers + static assets: `run_worker_first = ["/waterbody/*"]`). Cloudflare's `_redirects` holds
 * at most 2,000 static rules, far under 19k, so the map ships inside the worker. Anything not in the map falls through to the
 * assets (and their real 404).
 */
/**
 * The site's worker (Cloudflare static assets run it first for `/waterbody/*` and `/water/*`):
 *   - v1 `/waterbody/<id>/` → one 301 (the map above);
 *   - (T279) `/water/<slug>` → the page's STORED COMPRESSED BYTES (`index.html.br` / `.gz`, compressed.ts) with their
 *     `Content-Encoding`, by the request's Accept-Encoding (brotli first); a client that takes neither gets the gzip
 *     inflated here. A slug with no page → the assets' answer (`_redirects`: a removed water's 301 to its region; else the 404).
 *   - (T487) `/gauge/<station>/card.png` → that gauge's share card as the feeds worker drew it (R2 `feeds/cards/<station>.png`,
 *     binding CARDS) — no drawing here; a card that is not there → the site's fixed card (`/share/gauge.png`, `x-card: site`)
 *     AND a marker under `private/cards-missing/` the feeds worker reports. `/gauge/<station>` or a stale slug → one 301 to
 *     the gauge's page.
 *   - (T1271) `/_expo/static/js/web/<name>.js` → the file's STORED BROTLI (`<name>.js.br`, quality 11, written beside it by
 *     deploy/lib/precompress-js.sh) for a browser that takes brotli, as the water pages are; any other client gets the
 *     assets' own answer (the edge compresses it, zstd for a browser that takes it: ~20% larger than brotli 11).
 *   - any other path ending in `/` (the host runs the worker first for every path that ends in a slash too) → ONE 301 to the path without it: the
 *     assets' `drop-trailing-slash` would answer 307, a temporary redirect search engines do not consolidate.
 * Everything else is the assets' own answer.
 */
export function legacyWorker(map: Readonly<Record<string, string>>, htmlCache = "public, max-age=300, must-revalidate",
                             gauges: Readonly<Record<string, string>> = {}): string {
  return `// generated by tools/seo (legacy.ts): v1 /waterbody/<id>/ -> one 301; /water/<slug> -> its stored compressed page;
// (T487) /gauge/<station>/card.png -> the card the feeds worker drew (R2, binding CARDS), else the site card + a marker. Do not edit.
const MAP = ${JSON.stringify(map)};
const WATER = /^\\/water\\/[a-z0-9-]+$/;
const GAUGE = ${JSON.stringify(gauges)};
const JS = /^\\/_expo\\/static\\/js\\/web\\/[\\w.-]+\\.js$/;
const GAUGE_PATH = /^\\/gauge\\/([A-Za-z0-9]+)(\\/[^/]*)?$/;
const CARD_CACHE = "public, max-age=900";
// (T487) a missing card: one marker per station under private/cards-missing/ (refreshed at most hourly), read back into the
// owner's digest by the feeds worker's gauge run (src/gauges/card/card.ts cardEvents). No binding: said in the log.
async function missing(env, st) {
  if (!env.CARDS) { console.error("gauge card: no CARDS binding on the site worker; " + st + " answered with the site card"); return; }
  const key = "private/cards-missing/" + st + ".json", at = new Date().toISOString();
  const was = await env.CARDS.get(key);
  let m = { station: st, first: at, last: at, count: 0 };
  if (was) { try { m = await was.json(); } catch (e) { console.error("gauge card: marker " + key + " unreadable, replaced: " + e); } }
  if (m.count && Date.parse(at) - Date.parse(m.last) < 3600000) return;
  m.last = at; m.count = (m.count || 0) + 1;
  await env.CARDS.put(key, JSON.stringify(m), { httpMetadata: { contentType: "application/json" } });
}
async function card(request, env, ctx, url, st) {
  const obj = env.CARDS ? await env.CARDS.get("feeds/cards/" + st + ".png") : null;
  if (obj) {
    const headers = new Headers({ "content-type": "image/png", "cache-control": CARD_CACHE, etag: obj.httpEtag });
    return new Response(request.method === "HEAD" ? null : obj.body, { status: 200, headers });
  }
  ctx.waitUntil(missing(env, st).catch((e) => console.error("gauge card: marker for " + st + " not written: " + e)));
  const site = await env.ASSETS.fetch(new Request(url.origin + "/share/gauge.png"));
  const headers = new Headers(site.headers);
  headers.set("cache-control", "public, max-age=300");
  headers.set("x-card", "site");
  return new Response(request.method === "HEAD" ? null : site.body, { status: site.status, headers });
}
function gauge(request, env, ctx, url, p) {
  const m = GAUGE_PATH.exec(p);
  const want = m && Object.prototype.hasOwnProperty.call(GAUGE, m[1]) ? GAUGE[m[1]] : undefined;
  if (want === undefined) return env.ASSETS.fetch(request);
  if (m[2] === "/card.png") return card(request, env, ctx, url, m[1]);
  // the station alone, or a slug the gauge no longer has (renamed): one 301 to its page
  if (p !== want) return Response.redirect(url.origin + want + url.search, 301);
  return env.ASSETS.fetch(request);
}
// (T1271, T912) does the CLIENT take this coding? On Cloudflare's edge a worker always sees "Accept-Encoding: br, gzip" whatever the
// client sent; the client's own value is request.cf.clientAcceptEncoding (the header is read only where cf does not carry it: tests,
// wrangler dev). q=0 refuses; "*" counts for any coding; none sent takes none (the edge treats that as identity).
function takes(request, coding) {
  // where cf exists and names no client value, the client sent none: never the header there (the edge rewrote it), so the plain script
  const ae = request.cf ? (request.cf.clientAcceptEncoding ?? "") : (request.headers.get("accept-encoding") ?? "");
  let want = null, star = null;
  for (const part of ae.split(",")) {
    const [c, ...params] = part.trim().toLowerCase().split(";");
    const qp = params.map((x) => x.trim()).find((x) => x.startsWith("q="));
    const ok = !qp || Number(qp.slice(2)) > 0;
    if (c === coding || (coding === "gzip" && c === "x-gzip")) want = ok;
    else if (c === "*") star = ok;
  }
  return want ?? star ?? false;
}
async function water(request, env, url, p) {
  const br = takes(request, "br"), gz = takes(request, "gzip");
  const stored = await env.ASSETS.fetch(new Request(url.origin + p + "/index.html." + (br ? "br" : "gz")));
  if (stored.status !== 200) return env.ASSETS.fetch(request);
  const headers = new Headers(stored.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", ${JSON.stringify(htmlCache)});
  headers.set("vary", "Accept-Encoding");
  if (!br && !gz) {
    headers.delete("content-encoding"); headers.delete("content-length");
    return new Response(stored.body.pipeThrough(new DecompressionStream("gzip")), { status: 200, headers });
  }
  headers.set("content-encoding", br ? "br" : "gzip");
  return new Response(request.method === "HEAD" ? null : stored.body, { status: 200, headers, encodeBody: "manual" });
}
// (T1271) a hashed app script as its stored brotli: a client that does not take brotli gets the assets' own answer. The stored file
// is asked for whole (no If-None-Match / Range): the name carries the content hash, the answer is immutable, a script is never ranged.
// Anything that stops the stored answer (no file, or the assets binding throwing) is said in the log and answered by the plain
// script: those are the RIGHT bytes (the same script, compressed by the edge), so this is not a silent fallback to a wrong or
// empty answer; and it keeps the worker from turning a script request into a 1101 and a blank app where it never ran before.
async function script(request, env, url, p) {
  if (!takes(request, "br")) return env.ASSETS.fetch(request);
  let stored;
  try { stored = await env.ASSETS.fetch(new Request(url.origin + p + ".br")); }
  catch (e) { console.error("script: the stored brotli for " + p + " could not be read (" + e + "); answered by the assets"); return env.ASSETS.fetch(request); }
  // site.sh refuses a build with a script that has no .br; a deploy that slipped through is said in the log
  if (stored.status !== 200) { console.error("script: no stored brotli for " + p + " (" + stored.status + "); answered by the assets"); return env.ASSETS.fetch(request); }
  const headers = new Headers(stored.headers);
  headers.set("content-type", "text/javascript; charset=utf-8");
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("content-encoding", "br");
  headers.set("vary", "Accept-Encoding");
  return new Response(request.method === "HEAD" ? null : stored.body, { status: 200, headers, encodeBody: "manual" });
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let p = url.pathname.length > 1 && url.pathname.endsWith("/") ? url.pathname.slice(0, -1) : url.pathname;
    try { p = decodeURI(p); } catch (e) {}
    const to = Object.prototype.hasOwnProperty.call(MAP, p) ? MAP[p] : undefined;
    if (to !== undefined) return Response.redirect(url.origin + to, 301);
    // one URL form, no trailing slash: a PERMANENT redirect (the assets' own drop-trailing-slash answers 307)
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) return Response.redirect(url.origin + url.pathname.replace(/\\/+$/, "") + url.search, 301);
    if (WATER.test(p)) return water(request, env, url, p);
    if (JS.test(p)) return script(request, env, url, p);
    if (p.startsWith("/gauge/")) return gauge(request, env, ctx, url, p);
    return env.ASSETS.fetch(request);
  },
};
`;
}
