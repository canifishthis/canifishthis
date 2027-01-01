// T2171: CLARITY ANSWERS from the app: `POST /clarity` (public), how clear a reader at a river says the water is, stored one
// JSON per answer in the PRIVATE part of the bucket.
//
//   POST /clarity       a `clarity/1` payload (app/packages/core/src/clarityAnswer.ts). Validated (size, shape, limits: the app's,
//                       enforced again here since anyone can POST), counted per address and per day as a report is, stored at
//                       private/clarity/<received day>/<id>.json. Answers {ok, id}. The same id re-sent (the app's outbox after
//                       a lost answer, across midnight too) is stored once.
//   GET /clarity/list   (Bearer RUN_TOKEN) every stored answer since `?since=YYYY-MM-DD` (default: 30 days), newest first.
//
// PRIVACY: what is stored is the payload and the time it arrived: no IP, no User-Agent, no install id, no coordinates. A key the
// app never sends is refused, so none of these can slip in.
import { jsonResponse, readJsonBody, type R2BucketLike } from "./io";
import { CORS, CLARITY_PER_DAY_TOTAL, dailyTotal, LIMIT_PREFIXES, listKeys, noSalt, rateLimit, TEST_PER_DAY_TOTAL, TEST_TOTAL_PREFIX, type ReportEnv } from "./reports";

export const CLARITY_PREFIX = "private/clarity/";
/** a tool's answers (`test: true`), honoured on staging alone, as a report's is (T291) */
export const TEST_CLARITY_PREFIX = "private/clarity-test/";
export const CLARITY_LIMITS_PREFIX = LIMIT_PREFIXES[4];
export const CLARITY_FORMAT = "clarity/1";
/** the app's limits (core CLARITY_LIMITS), and the body's size */
export const CLARITY_LIMITS = { bytes: 2048, cm: [1, 1000], ntu: [0, 4000], field: 200 } as const;
/** one address's answers a day. No gap between two: a day's answers made with no signal arrive together */
export const CLARITY_PER_DAY = 50;
const KEYS = ["format", "id", "created", "water", "section", "release", "clarity", "measured", "app", "test"] as const;

export interface StoredClarity {
  format: typeof CLARITY_FORMAT; id: string; created: string; received: string;
  water: string | null; section: number | null; release: string; clarity: number;
  measured?: { by: "card"; cm: number; over?: true } | { by: "meter"; ntu: number };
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

/** The payload, checked, or the reason it is refused. */
export function validateClarity(raw: unknown): { ok: true; answer: Omit<StoredClarity, "received"> } | { ok: false; error: string } {
  const no = (error: string) => ({ ok: false as const, error });
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return no("not a clarity answer");
  const r = raw as Record<string, unknown>;
  if (r.format !== CLARITY_FORMAT) return no(`format must be ${CLARITY_FORMAT}`);
  const unknown = Object.keys(r).find((k) => !(KEYS as readonly string[]).includes(k));
  if (unknown) return no("an unknown field");
  if (typeof r.id !== "string" || !/^[0-9a-f]{16}$/.test(r.id)) return no("bad id");
  if (typeof r.created !== "string" || Number.isNaN(Date.parse(r.created)) || r.created.length > 40) return no("bad created");
  if (r.water !== null && !short(r.water)) return no("bad water");
  if (r.section !== null && !(typeof r.section === "number" && Number.isSafeInteger(r.section) && r.section >= 0)) return no("bad section");
  if (r.water === null && r.section === null) return no("no place");
  if (!short(r.release)) return no("bad release");
  if (!(within(r.clarity, [1, 5]) && Number.isInteger(r.clarity))) return no("bad clarity");
  if (r.app !== null && !short(r.app)) return no("bad app");
  if (r.test !== undefined && typeof r.test !== "boolean") return no("bad test");
  const m = measured(r.measured);
  if (m === "bad") return no("bad measured");
  return { ok: true, answer: { format: CLARITY_FORMAT, id: r.id, created: r.created, water: r.water as string | null, section: r.section as number | null,
    release: r.release, clarity: r.clarity, ...(m ? { measured: m } : {}), app: r.app as string | null, ...(r.test === true ? { test: true as const } : {}) } };
}

/** POST /clarity */
export async function handleClarity(req: Request, env: ReportEnv, now: Date = new Date()): Promise<Response> {
  const unset = noSalt(env);
  if (unset) return unset;
  const b = await readJsonBody(req, CLARITY_LIMITS.bytes, "answer too large");
  if (!b.ok) return json({ ok: false, error: b.error }, b.status);
  const v = validateClarity(b.body);
  if (!v.ok) return json({ ok: false, error: v.error }, 400);
  const isTest = v.answer.test === true && env.FEEDS_ENV === "staging";
  if (!isTest) delete v.answer.test;
  const prefix = isTest ? TEST_CLARITY_PREFIX : CLARITY_PREFIX;
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10), t = now.getTime();
  const key = `${prefix}${day(t)}/${v.answer.id}.json`;
  let refused: string | null;
  try {
    if (await env.BUCKET.get(key) || await env.BUCKET.get(`${prefix}${day(t - 86_400_000)}/${v.answer.id}.json`)) return json({ ok: true, id: v.answer.id }, 200);
    refused = await rateLimit(env, req.headers.get("CF-Connecting-IP") ?? "unknown", now, { prefix: CLARITY_LIMITS_PREFIX, gapMs: 0, perDay: CLARITY_PER_DAY, edge: false })
      ?? (isTest ? await dailyTotal(env.BUCKET, TEST_TOTAL_PREFIX(CLARITY_LIMITS_PREFIX), now, TEST_PER_DAY_TOTAL)
        : await dailyTotal(env.BUCKET, CLARITY_LIMITS_PREFIX, now, CLARITY_PER_DAY_TOTAL));
  } catch (e) {
    console.error(JSON.stringify({ job: "clarity", limitError: String(e) }));
    return json({ ok: false, error: "the answer could not be counted; it is kept and sent again later" }, 503);
  }
  if (refused) return json({ ok: false, error: refused }, 429);
  const stored: StoredClarity = { ...v.answer, received: now.toISOString() };
  try {
    await env.BUCKET.put(key, JSON.stringify(stored), { httpMetadata: { contentType: "application/json" } });
  } catch (e) {
    console.error(JSON.stringify({ job: "clarity", storeError: String(e) }));
    return json({ ok: false, error: "could not store the answer" }, 500);
  }
  return json({ ok: true, id: v.answer.id }, 201);
}

const READS_AT_ONCE = 6;
/** GET /clarity/list (authed): the answers received since a day, newest first; `truncated` and `skipped` say when the list is not whole. */
export async function listClarity(bucket: R2BucketLike, since: string, max = 500): Promise<{ answers: StoredClarity[]; truncated: boolean; skipped: number }> {
  const keys = (await listKeys(bucket, CLARITY_PREFIX, Infinity))
    .filter((k) => { const day = /^(\d{4}-\d{2}-\d{2})\//.exec(k.slice(CLARITY_PREFIX.length))?.[1]; return day !== undefined && day >= since; }).sort().reverse();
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
  return { answers: answers.sort((a, b) => (a.received < b.received ? 1 : a.received > b.received ? -1 : 0)), truncated: keys.length > max, skipped: want.length - answers.length };
}
