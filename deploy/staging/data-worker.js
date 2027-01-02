// STAGING data worker (bc-fishing-r2-staging -> data-staging.canifishthis.ca). Serves the staging bucket as stored:
// GET/HEAD/OPTIONS, Range, CORS, and each object's own Content-Type / Content-Encoding / Cache-Control (publish.py sets
// them). A gzip-stored release file is passed through with encodeBody "manual": the v1 worker (archive/r2-worker) let the
// runtime gzip it a second time, so the app's sha256 check of the decoded bytes failed (seen 2026-10-28). Production's
// data worker has the same defect: fix it the same way before a release goes to prod (T86).
// (T912) ...except to a client that does not take gzip (Android's DownloadManager sends `Accept-Encoding: identity`):
// the edge decoded the passed-through gzip for it and sent it chunked, with no Content-Length and no ETag, so a cut system
// download could never resume. Such a client gets the STORED gzip bytes as a plain octet-stream (no Content-Encoding):
// their real length, the ETag, Range/206. The app unpacks a gzip body itself and checks the decoded bytes (verifyAsync).
// (T1337) a gauge station's URL (feeds/live/<station>.json) is answered from the shard object that holds it (the feeds
// worker writes 16 shards per run, not one object per station: R2 bills a write per object). Same rule on both sides.
import { shardKeyOfStation, STATION_ID } from "../../app/packages/core/src/gaugeShards.ts";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  // (T251) X-App-Version: the app names its version on every data request (a phone also in its User-Agent)
  "Access-Control-Allow-Headers": "Range, If-None-Match, If-Modified-Since, Content-Type, X-App-Version",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Content-Type, Content-Encoding, ETag",
  "Access-Control-Max-Age": "86400",
};
// (T249) per-IP rate limit (the RL binding, data.wrangler.toml [[ratelimits]]): 300 per 10 s per IP per Cloudflare
// location — a map session pans at a few hundred tile range requests a MINUTE; a sustained flood gets 429. Absent / throwing
// binding = no limit (never take the data down).
async function limited(request, env) {
  if (!env.RL) return null;
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  try { if ((await env.RL.limit({ key: `data:${ip}` })).success) return null; } catch { return null; }
  return new Response("Too Many Requests\n", { status: 429, headers: { ...CORS, "Retry-After": "60", "Cache-Control": "no-store" } });
}
// (T912) does the CLIENT take gzip? The runtime shows a worker `Accept-Encoding: br, gzip` on every incoming request and
// keeps the client's own value in request.cf.clientAcceptEncoding (developers.cloudflare.com/fundamentals/reference/
// http-headers); the header is read only where cf does not carry it (outside the edge: tests, wrangler dev). The edge
// treats a request with no Accept-Encoding as one that takes no encoding (curl), so none here means no gzip.
function takesGzip(request) {
  const ae = request.cf?.clientAcceptEncoding ?? request.headers.get("Accept-Encoding") ?? "";
  let gzip = null, star = null;
  for (const part of ae.split(",")) {
    const [coding, ...params] = part.trim().toLowerCase().split(";");
    const qp = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    const ok = !qp || Number(qp.slice(2)) > 0;
    if (coding === "gzip" || coding === "x-gzip") gzip = ok;
    else if (coding === "*") star = ok;
  }
  return gzip ?? star ?? false;
}
// weak comparison (RFC 9110 §13.1.2): the edge weakens our ETag to W/"…" when it gzips a response, so the app sends the
// weak form back; strip W/ on both sides, accept a list and "*"
const bare = (t) => t.trim().replace(/^W\//, "");
const notModified = (request, etag) => {
  const inm = request.headers.get("If-None-Match");
  return !!inm && (inm.trim() === "*" || inm.split(",").map(bare).includes(bare(etag)));
};
const STATION_URL = /^feeds\/live\/([^/]+)\.json$/;
const UTF8 = new TextEncoder();
// (T1337) A STATION FILE, SLICED OUT OF ITS SHARD: the bytes the gauge run made for it, the ETag a hash of those bytes (the
// shard's own etag would change with every station in it), the headers a stored station object had. A station its shard
// does not hold is 404, never an empty file; a shard that is missing or does not read is shown (503 / 500, and logged).
// A Range header is not honoured here (a station file is one small answer: the whole body, 200).
async function stationFile(request, station, env) {
  const key = `feeds/live/${shardKeyOfStation(station)}`;
  const shard = await env.BUCKET.get(key);
  const fail = (status, why) => { console.error(`${key}: ${why}`); return new Response(`${why}\n`, { status, headers: { ...CORS, "Cache-Control": "no-store" } }); };
  if (!shard) return fail(503, "the station shard does not exist (the gauge run has not written it)");
  let all;
  try { all = JSON.parse(await shard.text()); } catch (e) { return fail(500, `the station shard does not parse (${e instanceof Error ? e.message : String(e)})`); }
  const text = all && typeof all === "object" ? all[station] : undefined;
  if (typeof text !== "string") return new Response("Not Found", { status: 404, headers: CORS });
  const bytes = UTF8.encode(text);
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const etag = `"${[...sum.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("")}"`;
  const headers = new Headers(CORS);
  headers.set("Content-Type", "application/json");
  headers.set("Cache-Control", "public, max-age=300");
  headers.set("ETag", etag);
  if (notModified(request, etag)) return new Response(null, { status: 304, headers });
  if (request.method === "HEAD") { headers.set("Content-Length", String(bytes.length)); return new Response(null, { status: 200, headers }); }
  return new Response(bytes, { status: 200, headers });
}
// (T1478) NO CRAWLER INDEXES THIS HOST, BUT IT MAY READ IT: every response says noindex, nofollow (Search Console listed this
// host's release files, feed cards and its root), and /robots.txt allows reading. Never `Disallow: /` here: Google draws the
// site's pages with the files of this host, and while robots.txt refused them (production, 2026-12-16 to this change) the home
// page drew only its loading words and the Fraser and Skeena only "Checking today's rules". A refused file is never fetched,
// so its noindex is not seen either. The CORS, caching, ETag and encoding headers are as they were; the app ignores both.
export const ROBOTS_TXT = "User-agent: *\nAllow: /\n";
export const NOINDEX = "noindex, nofollow";
function noindex(res) { res.headers.set("X-Robots-Tag", NOINDEX); return res; }   // every answer is built in this worker: its headers can be set
async function route(request, env) {
    const slow = await limited(request, env);
    if (slow) return slow;
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: CORS });
    // (T436) a bad escape (`%zz`) is Not Found with CORS, not a URIError's bare 500
    let key;
    try { key = decodeURIComponent(new URL(request.url).pathname.slice(1)); }
    catch { return new Response("Not Found", { status: 404, headers: CORS }); }
    // (T251) which app asked, in `wrangler tail` / Workers Logs: the update checks (manifests, feed indexes) only
    const ver = request.headers.get("X-App-Version");
    if (ver && (key.endsWith("manifest.json") || key.endsWith("index.json"))) console.log(`${key} app=${ver}`);
    if (!key || key.split("/").includes("..")) return new Response("Not Found", { status: 404, headers: CORS });
    // T225: the feeds worker keeps its state (notified keys, runs archive, roster, DFO entries + page corpus) under
    // private/ in the same bucket; never serve it.
    // (T249) also "./private/…", "/private/…", "PRIVATE/…" and the bare prefix: never anything that could be read as it
    if (/^[\/.]*private(\/|$)/i.test(key)) return new Response("Not Found", { status: 404, headers: CORS });
    const sm = STATION_URL.exec(key);
    if (sm && STATION_ID.test(sm[1])) return stationFile(request, sm[1], env);
    const range = request.headers.get("Range");
    let opts = {};
    const m = range && /^bytes=(\d+)-(\d*)$/.exec(range);
    if (m) opts = { range: { offset: Number(m[1]), ...(m[2] ? { length: Number(m[2]) - Number(m[1]) + 1 } : {}) } };
    const obj = request.method === "HEAD" ? await env.BUCKET.head(key) : await env.BUCKET.get(key, opts);
    if (!obj) return new Response("Not Found", { status: 404, headers: CORS });
    const headers = new Headers(CORS);
    obj.writeHttpMetadata(headers);
    headers.set("ETag", obj.httpEtag);
    // R2 httpMetadata.contentDisposition (the dev APK: `attachment; filename=...`) — writeHttpMetadata already copies it; set it
    // explicitly so it survives however the runtime filters, and expose it to CORS readers
    if (obj.httpMetadata?.contentDisposition) headers.set("Content-Disposition", obj.httpMetadata.contentDisposition);
    if (!headers.has("Cache-Control")) headers.set("Cache-Control", "public, max-age=300");
    if (key.endsWith(".wasm")) headers.set("Content-Type", "application/wasm");
    // (T912) a gzip-stored file to a client that does not take gzip: the stored bytes as they are, not encoded (see the top)
    const raw = headers.get("Content-Encoding")?.toLowerCase() === "gzip" && !takesGzip(request);
    if (raw) {
      headers.delete("Content-Encoding");
      headers.set("Content-Type", "application/octet-stream");
      headers.append("Vary", "Accept-Encoding");
    }
    const inm = request.headers.get("If-None-Match");
    if (!range && notModified(request, obj.httpEtag)) return new Response(null, { status: 304, headers });
    if (request.method === "HEAD") { headers.set("Content-Length", String(obj.size)); return new Response(null, { status: 200, headers }); }
    let status = 200, sent = obj.size;
    if (m && obj.range) {
      const off = obj.range.offset ?? 0, len = obj.range.length ?? obj.size - off;
      headers.set("Content-Range", `bytes ${off}-${off + len - 1}/${obj.size}`);
      status = 206; sent = len;
    }
    headers.set("Accept-Ranges", "bytes");
    // (T912) the stored bytes' length, said outright (the slice's on a 206): what lets a cut system download resume
    if (raw) headers.set("Content-Length", String(sent));
    return new Response(obj.body, { status, headers, encodeBody: headers.has("Content-Encoding") ? "manual" : "automatic" });
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/robots.txt" && (request.method === "GET" || request.method === "HEAD")) {
      return noindex(new Response(request.method === "HEAD" ? null : ROBOTS_TXT, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400", ...CORS } }));
    }
    return noindex(await route(request, env));
  },
};
