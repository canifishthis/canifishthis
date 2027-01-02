// T2171: CLARITY ANSWERS from the app: `POST /clarity` (public), how clear a reader at a river says the water is, stored one
// JSON per answer in the PRIVATE part of the bucket.
//
//   POST /clarity       a `clarity/1` payload (app/packages/core/src/clarityAnswer.ts). Validated (size, shape, limits: the app's,
//                       enforced again here since anyone can POST), counted per address and per day as a report is, stored at
//                       private/clarity/<received day>/<id>.json. Answers {ok, id}. The same id re-sent (the app's outbox after
//                       a lost answer, across midnight too) is stored once.
//                       A photo (base64 WebP, at most 300 kB) is stored beside it as <id>.webp, once it is known to hold the picture alone: no
//                       place, time or camera in it. Its number a day, from everyone, has a limit of its own.
//   GET /clarity/photo/<day>/<id>   (Bearer RUN_TOKEN) the photo of an answer listed with `photo: true`; the day is that of its `received`.
//   GET /clarity/list   (Bearer RUN_TOKEN) every stored answer since `?since=YYYY-MM-DD` (default: 30 days), newest first. 500 at a time: `next` is
//                       the `&before=` of the next page. An id stored twice (sent again two days or more later) is listed once.
//
// PRIVACY: what is stored is the payload and the time it arrived: no IP, no User-Agent, no install id. A place only where the reader marked one on the map, to about 100 m. A key the
// app never sends is refused, so none of these can slip in.
import { jsonResponse, readJsonBody, type R2BucketLike } from "./io";
import { CORS, CLARITY_PER_DAY_TOTAL, CLARITY_PHOTOS_PER_DAY_TOTAL, CLARITY_PREFIX, dailyTotal, LIMIT_PREFIXES, listKeys, noSalt, rateLimit, realDay, TEST_CLARITY_PREFIX, TEST_PER_DAY_TOTAL, TEST_TOTAL_PREFIX, type ReportEnv } from "./reports";

export const CLARITY_LIMITS_PREFIX = LIMIT_PREFIXES[4];
export const CLARITY_FORMAT = "clarity/1";
/** the app's limits (core CLARITY_LIMITS), and the body's size */
export const CLARITY_LIMITS = { bytes: 403_000, cm: [1, 1000], ntu: [0, 4000], field: 200, lat: [48, 61], lon: [-140, -113], back: 8, photo: 300_000 } as const;
/** one address's answers a day. No gap between two: a day's answers made with no signal arrive together */
export const CLARITY_PER_DAY = 50;
/** the time as the app writes it (`toISOString`): Date.parse alone also takes free text such as "1 (any words)" */
const CREATED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const KEYS = ["format", "id", "created", "seen", "water", "section", "at", "release", "clarity", "measured", "photo", "app", "test"] as const;

export interface StoredClarity {
  format: typeof CLARITY_FORMAT; id: string; created: string; seen: string; received: string;
  water: string | null; section: number | null; at?: { lat: number; lon: number }; release: string; clarity: number;
  measured?: { by: "card"; cm: number; over?: true } | { by: "meter"; ntu: number };
  /** its photo is beside it, at private/clarity/<day>/<id>.webp */
  photo?: true;
  app: string | null; test?: true;
}

const json = (body: unknown, status: number) => jsonResponse(body, status, CORS);
const within = (v: unknown, [lo, hi]: readonly [number, number]): v is number => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const only = (o: object, keys: readonly string[]): boolean => Object.keys(o).every((k) => keys.includes(k));
const short = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= CLARITY_LIMITS.field;

function measured(v: unknown): StoredClarity["measured"] | "bad" {
  if (v === undefined) return undefined;
  if (!v || typeof v !== "object" || Array.isArray(v)) return "bad";
  const m = v as Record<string, unknown>;
  if (m.by === "card" && only(m, ["by", "cm", "over"]) && within(m.cm, CLARITY_LIMITS.cm) && (m.over === undefined || m.over === true))
    return { by: "card", cm: m.cm, ...(m.over ? { over: true as const } : {}) };
  if (m.by === "meter" && only(m, ["by", "ntu"]) && within(m.ntu, CLARITY_LIMITS.ntu)) return { by: "meter", ntu: m.ntu };
  return "bad";
}

/** a place in B.C. to three decimals (about 100 m), as the app rounds it: a closer one is refused, so none is ever kept */
function marked(v: unknown): { lat: number; lon: number } | "bad" {
  if (!v || typeof v !== "object" || Array.isArray(v) || !only(v, ["lat", "lon"])) return "bad";
  const { lat, lon } = v as Record<string, unknown>, rough = (n: number) => Math.round(n * 1000) / 1000 === n;
  return within(lat, CLARITY_LIMITS.lat) && within(lon, CLARITY_LIMITS.lon) && rough(lat) && rough(lon) ? { lat, lon } : "bad";
}

/** the parts a WebP picture may have: the picture itself and its colour profile. Not EXIF or XMP, where a place, a time or a camera would be */
const WEBP_PARTS = ["VP8 ", "VP8L", "VP8X", "ALPH", "ICCP"];
/** The bytes of a base64 WebP that is whole, within the limit, and holds nothing but the picture; else "bad". */
export function plainWebp(v: unknown): Uint8Array | "bad" {
  if (typeof v !== "string" || !v || v.length > Math.ceil(CLARITY_LIMITS.photo / 3) * 4 || v.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(v)) return "bad";
  const b = Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
  if (b.length < 20) return "bad";
  const at = new DataView(b.buffer), name = (i: number) => String.fromCharCode(...b.subarray(i, i + 4));
  if (name(0) !== "RIFF" || name(8) !== "WEBP" || at.getUint32(4, true) + 8 !== b.length) return "bad";
  let i = 12, picture = false;
  while (i + 8 <= b.length) {
    const part = name(i), size = at.getUint32(i + 4, true);
    if (!WEBP_PARTS.includes(part)) return "bad";
    picture ||= part === "VP8 " || part === "VP8L";
    i += 8 + size + (size % 2);
  }
  return picture && i === b.length ? b : "bad";
}

/** a real day, not after the one Send was pressed on (by UTC, never behind B.C.'s) and at most `back` days before it */
function seenOk(seen: unknown, created: string): boolean {
  if (typeof seen !== "string" || !realDay(seen)) return false;
  const days = (Date.parse(created.slice(0, 10)) - Date.parse(seen)) / 86_400_000;
  return days >= 0 && days <= CLARITY_LIMITS.back;
}

/** The payload, checked, or the reason it is refused. */
export function validateClarity(raw: unknown): { ok: true; answer: Omit<StoredClarity, "received">; photo: Uint8Array | null } | { ok: false; error: string } {
  const no = (error: string) => ({ ok: false as const, error });
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return no("not a clarity answer");
  const r = raw as Record<string, unknown>;
  if (r.format !== CLARITY_FORMAT) return no(`format must be ${CLARITY_FORMAT}`);
  const unknown = Object.keys(r).find((k) => !(KEYS as readonly string[]).includes(k));
  if (unknown) return no("an unknown field");
  if (typeof r.id !== "string" || !/^[0-9a-f]{16}$/.test(r.id)) return no("bad id");
  if (typeof r.created !== "string" || !CREATED.test(r.created) || Number.isNaN(Date.parse(r.created))) return no("bad created");
  if (!seenOk(r.seen, r.created)) return no("bad seen");
  if (r.water !== null && !short(r.water)) return no("bad water");
  if (r.section !== null && !(typeof r.section === "number" && Number.isSafeInteger(r.section) && r.section >= 0)) return no("bad section");
  if (r.water === null && r.section === null) return no("no place");
  const at = r.at === undefined ? null : marked(r.at);
  if (at === "bad") return no("bad at");
  if (!short(r.release)) return no("bad release");
  if (!(within(r.clarity, [1, 5]) && Number.isInteger(r.clarity))) return no("bad clarity");
  if (r.app !== null && !short(r.app)) return no("bad app");
  if (r.test !== undefined && typeof r.test !== "boolean") return no("bad test");
  const m = measured(r.measured);
  if (m === "bad") return no("bad measured");
  const photo = r.photo === undefined ? null : plainWebp(r.photo);
  if (photo === "bad") return no("bad photo");
  return { ok: true, photo, answer: { format: CLARITY_FORMAT, id: r.id, created: r.created, seen: r.seen as string, water: r.water as string | null, section: r.section as number | null, ...(at ? { at } : {}),
    release: r.release, clarity: r.clarity, ...(m ? { measured: m } : {}), ...(photo ? { photo: true as const } : {}), app: r.app as string | null, ...(r.test === true ? { test: true as const } : {}) } };
}

/** POST /clarity */
export async function handleClarity(req: Request, env: ReportEnv, now: Date = new Date()): Promise<Response> {
  const unset = noSalt(env);
  if (unset) return unset;
  const b = await readJsonBody(req, CLARITY_LIMITS.bytes, "answer too large");
  if (!b.ok) return json({ ok: false, error: b.error }, b.status);
  const v = validateClarity(b.body);
  if (!v.ok) return json({ ok: false, error: v.error }, 400);
  if (v.answer.seen > now.toISOString().slice(0, 10)) return json({ ok: false, error: "bad seen" }, 400);   // a phone whose clock runs days ahead
  const isTest = v.answer.test === true && env.FEEDS_ENV === "staging";
  if (!isTest) delete v.answer.test;
  const prefix = isTest ? TEST_CLARITY_PREFIX : CLARITY_PREFIX;
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10), t = now.getTime();
  const key = `${prefix}${day(t)}/${v.answer.id}.json`;
  let refused: string | null;
  try {
    if (await env.BUCKET.get(key) || await env.BUCKET.get(`${prefix}${day(t - 86_400_000)}/${v.answer.id}.json`)) return json({ ok: true, id: v.answer.id }, 200);
    refused = await rateLimit(env, req.headers.get("CF-Connecting-IP") ?? "unknown", now, { prefix: CLARITY_LIMITS_PREFIX, gapMs: 0, perDay: CLARITY_PER_DAY, edge: false })
      ?? (v.photo ? await dailyTotal(env.BUCKET, `${CLARITY_LIMITS_PREFIX}${isTest ? "test-" : ""}photo-`, now, CLARITY_PHOTOS_PER_DAY_TOTAL) : null)
      ?? (isTest ? await dailyTotal(env.BUCKET, TEST_TOTAL_PREFIX(CLARITY_LIMITS_PREFIX), now, TEST_PER_DAY_TOTAL)
        : await dailyTotal(env.BUCKET, CLARITY_LIMITS_PREFIX, now, CLARITY_PER_DAY_TOTAL));
  } catch (e) {
    console.error(JSON.stringify({ job: "clarity", limitError: String(e) }));
    return json({ ok: false, error: "the answer could not be counted; it is kept and sent again later" }, 503);
  }
  if (refused) return json({ ok: false, error: refused }, 429);
  const stored: StoredClarity = { ...v.answer, received: now.toISOString() };
  try {
    // the photo first: an answer never names one that is not there
    if (v.photo) await (env.BUCKET as unknown as ClarityPhotos).put(key.replace(/json$/, "webp"), v.photo, { httpMetadata: { contentType: "image/webp" } });
    await env.BUCKET.put(key, JSON.stringify(stored), { httpMetadata: { contentType: "application/json" } });
  } catch (e) {
    console.error(JSON.stringify({ job: "clarity", storeError: String(e) }));
    return json({ ok: false, error: "could not store the answer" }, 500);
  }
  return json({ ok: true, id: v.answer.id }, 201);
}

/** GET /clarity/photo/<day>/<id> (authed): one answer's photo */
export async function clarityPhoto(bucket: ClarityPhotos, page: string): Promise<Response> {
  const o = await bucket.get(`${CLARITY_PREFIX}${page}.webp`);
  return o ? new Response(await o.arrayBuffer(), { headers: { "Content-Type": "image/webp", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } }) : new Response("Not Found", { status: 404 });
}
/** the bucket, where bytes go in and come out */
export interface ClarityPhotos { get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>; put(key: string, body: Uint8Array, opts: { httpMetadata: { contentType: string } }): Promise<unknown> }

const READS_AT_ONCE = 6;
const PAGE = /^\d{4}-\d{2}-\d{2}\/[0-9a-f]{16}$/;
export const isPage = (s: string): boolean => PAGE.test(s);
/** GET /clarity/list (authed): the answers received since a day, newest day first, `max` at a time; `next` is the `before` of the next page (null: the
 *  last), `skipped` counts what could not be read. An id stored twice is listed once, as it first came (the handler looks back one day only). */
export async function listClarity(bucket: R2BucketLike, since: string, before: string | null = null, max = 500): Promise<{ answers: StoredClarity[]; next: string | null; skipped: number }> {
  const seen = new Set<string>();
  const first = (await listKeys(bucket, CLARITY_PREFIX, Infinity)).map((k) => k.slice(CLARITY_PREFIX.length).replace(/\.json$/, "")).filter(isPage).sort()
    .filter((p) => { const id = p.slice(11); return !seen.has(id) && !!seen.add(id); });
  const keys = first.filter((p) => p >= since && (before === null || p < before)).reverse().map((p) => `${CLARITY_PREFIX}${p}.json`);
  const want = keys.slice(0, max), answers: StoredClarity[] = [];
  const read = async (k: string): Promise<StoredClarity | null> => {
    const o = await bucket.get(k);
    try { return o ? JSON.parse(await o.text()) as StoredClarity : null; } catch (e) {
      console.error(JSON.stringify({ job: "clarity", unreadable: k, error: String(e) }));   // and counted in `skipped`
      return null;
    }
  };
  for (let i = 0; i < want.length; i += READS_AT_ONCE)
    for (const a of await Promise.all(want.slice(i, i + READS_AT_ONCE).map(read))) if (a) answers.push(a);
  return { answers: answers.sort((a, b) => (a.received < b.received ? 1 : a.received > b.received ? -1 : 0)), next: keys.length > max ? want.at(-1)!.slice(CLARITY_PREFIX.length, -".json".length) : null, skipped: want.length - answers.length };
}
