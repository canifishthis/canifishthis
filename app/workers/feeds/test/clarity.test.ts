// T2171: POST /clarity and GET /clarity/list: an answer is stored privately with nothing of the person, a bad one is refused, the same id
// once, several from one address in a row (a day with no signal) all go, and the list needs the run token.
import { describe, expect, it } from "vitest";
import { CLARITY_LIMITS as APP_LIMITS, clarityAnswer, clarityPlace, CLARITY_BACK, claritySeen, measureOf } from "../../../packages/core/src/clarityAnswer";
import { personalKind } from "../src/backup";
import { CLARITY_LIMITS, CLARITY_PER_DAY, handleClarity, listClarity, plainWebp, validateClarity } from "../src/clarity";
import worker from "../src/index";
import type { R2BucketLike } from "../src/io";
import { CLARITY_PER_DAY_TOTAL, CLARITY_PHOTOS_PER_DAY_TOTAL, purgeLimits, purgeTestReports, totalKey } from "../src/reports";

class MemBucket implements R2BucketLike {
  m = new Map<string, string>(); photos = new Map<string, Uint8Array>();
  async head(k: string) { return this.m.has(k) ? {} : null; }
  async get(k: string) { const p = this.photos.get(k); if (p) return { text: async () => "", arrayBuffer: async () => p.slice().buffer }; const v = this.m.get(k); return v === undefined ? null : { text: async () => v }; }
  async put(k: string, b: string | Uint8Array) { if (typeof b === "string") this.m.set(k, b); else this.photos.set(k, b); }
  async delete(k: string | string[]) { for (const x of [k].flat()) this.m.delete(x); }
  async list(o: { prefix: string }) { return { objects: [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).sort().map((key) => ({ key })), truncated: false }; }
}
const NOW = new Date("2027-01-10T20:00:00Z");
const hex = (n: number) => n.toString(16).padStart(16, "0");
// what the APP builds is what the worker takes: the payload comes from core
const answer = (over: Record<string, unknown> = {}) => ({ ...clarityAnswer({ id: hex(1), created: "2027-01-10T19:59:00.000Z", seen: "2027-01-09", water: "gnis:25671", section: 812345,
  release: "r-320ad7c78d1a", clarity: 2, measured: null, app: "1.1.0 (70)" }), ...over });
const early = { created: "2027-01-01T10:00:00.000Z", seen: "2027-01-01" };
const post = (body: unknown, ip = "203.0.113.5") => new Request("https://w.example/clarity", { method: "POST", body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, "User-Agent": "UA/1" } });
const env = (BUCKET: R2BucketLike, more = {}) => ({ BUCKET, REPORT_SALT: "s", ...more });
const answers = (b: MemBucket) => [...b.m.keys()].filter((k) => !k.includes("/limits/"));

describe("POST /clarity (T2171)", () => {
  it("stores the answer by day and id, and nothing of the address or the browser", async () => {
    const b = new MemBucket();
    const sent = answer({ measured: measureOf("card", "45", true) });
    const r = await handleClarity(post(sent), env(b), NOW);
    expect([r.status, await r.json()]).toEqual([201, { ok: true, id: hex(1) }]);
    expect(answers(b)).toEqual([`private/clarity/2027-01-10/${hex(1)}.json`]);
    expect(JSON.parse(b.m.get(answers(b)[0]!)!)).toEqual({ ...sent, measured: { by: "card", cm: 45, over: true }, received: NOW.toISOString() });
    expect([...b.m.entries()].flat().join(" ")).not.toMatch(/203\.0\.113\.5|UA\/1/);
  });

  it("stores the same id once, also when it is sent again after midnight", async () => {
    const b = new MemBucket();
    await handleClarity(post(answer()), env(b), NOW);
    expect((await handleClarity(post(answer()), env(b), NOW)).status).toBe(200);
    expect((await handleClarity(post(answer()), env(b), new Date("2027-01-11T01:00:00Z"))).status).toBe(200);
    expect(answers(b)).toHaveLength(1);
  });

  it("takes a day's answers in one go, and refuses past the day's limit of one address, then of everyone", async () => {
    const b = new MemBucket();
    for (let i = 0; i < CLARITY_PER_DAY; i++) expect((await handleClarity(post(answer({ id: hex(i) })), env(b), NOW)).status).toBe(201);
    expect((await handleClarity(post(answer({ id: hex(999) })), env(b), NOW)).status).toBe(429);
    expect((await handleClarity(post(answer({ id: hex(999) }), "198.51.100.7"), env(b), NOW)).status).toBe(201);
    b.m.set(totalKey("private/clarity/limits/", "2027-01-10"), JSON.stringify({ day: "2027-01-10", n: CLARITY_PER_DAY_TOTAL }));
    expect((await handleClarity(post(answer({ id: hex(1000) }), "198.51.100.8"), env(b), NOW)).status).toBe(429);
  });

  it("refuses what is no answer, and any field the app does not send", () => {
    const bad: [Record<string, unknown>, string][] = [
      [{ format: "clarity/2" }, "format must be clarity/1"], [{ id: "x" }, "bad id"], [{ created: "soon" }, "bad created"], [{ created: "1 (my name)" }, "bad created"], [{ clarity: 0 }, "bad clarity"],
      [{ clarity: 6 }, "bad clarity"], [{ clarity: 2.5 }, "bad clarity"], [{ water: null, section: null }, "no place"], [{ section: -1 }, "bad section"],
      [{ release: "" }, "bad release"], [{ water: "w".repeat(201) }, "bad water"], [{ measured: { by: "card", cm: 0 } }, "bad measured"],
      [{ measured: { by: "card", cm: 1001 } }, "bad measured"], [{ measured: { by: "meter", ntu: -1 } }, "bad measured"], [{ measured: { by: "meter", ntu: 4, lat: 49 } }, "bad measured"],
      [{ lat: 49.1 }, "an unknown field"], [{ install: hex(3) }, "an unknown field"], [{ email: "a@b.ca" }, "an unknown field"]];
    for (const [over, error] of bad) expect([over, validateClarity(answer(over))]).toEqual([over, { ok: false, error }]);
    expect(validateClarity(answer({ section: null })).ok).toBe(true);
    expect(validateClarity(answer({ water: null })).ok).toBe(true);
  });

  it("takes the day the water was seen: from eight days before Send to the day of Send, never a day still to come", async () => {
    for (const [seen, ok] of [["2027-01-11", false], ["2027-01-10", true], ["2027-01-02", true], ["2027-01-01", false], ["2027-02-30", false], ["yesterday", false], [undefined, false], [20270109, false]] as const)
      expect([seen, validateClarity(answer({ seen }))]).toEqual([seen, ok ? expect.objectContaining({ ok: true }) : { ok: false, error: "bad seen" }]);
    for (let n = 0; n <= CLARITY_BACK; n++) {   // every day the app offers, in B.C.'s evening too, when UTC is a day ahead
      const created = "2027-01-10T05:00:00.000Z";
      expect([n, validateClarity(answer({ created, seen: claritySeen(Date.parse(created), n).day })).ok]).toEqual([n, true]);
    }
    const b = new MemBucket(), ahead = answer({ created: "2027-01-20T19:59:00.000Z", seen: "2027-01-20" });   // a phone's clock ten days ahead
    expect([(await handleClarity(post(ahead), env(b), NOW)).status, answers(b)]).toEqual([400, []]);
  });

  it("takes a place marked in B.C. to about 100 m, and none that is closer or elsewhere", () => {
    for (const [at, ok] of [[clarityPlace(49.795512, -123.203449), true], [{ lat: 49.7955, lon: -123.203 }, false], [{ lat: 40, lon: -123.2 }, false], [{ lat: 49.7, lon: -90 }, false], [{ lat: 49.7 }, false],
      [{ lat: 49.7, lon: -123.2, acc: 5 }, false], [[49.7, -123.2], false], [null, false], ["49.7,-123.2", false]] as const)
      expect([at, validateClarity(answer({ at }))]).toEqual([at, ok ? { ok: true, photo: null, answer: answer({ at }) } : { ok: false, error: "bad at" }]);
  });

  it("has the app's own limits", () => {
    expect(CLARITY_LIMITS).toMatchObject(APP_LIMITS);
  });

  it("without the salt, or with a counter that cannot be read: 503 and nothing stored", async () => {
    const b = new MemBucket();
    expect((await handleClarity(post(answer()), { BUCKET: b }, NOW)).status).toBe(503);
    b.m.set(totalKey("private/clarity/limits/", "2027-01-10"), "{");
    expect((await handleClarity(post(answer()), env(b), NOW)).status).toBe(503);
    expect(answers(b)).toEqual([]);
  });

  it("keeps a tool's answer apart on staging, and ignores the tag in production", async () => {
    const s = new MemBucket(), p = new MemBucket();
    await handleClarity(post(answer({ test: true })), env(s, { FEEDS_ENV: "staging" }), NOW);
    await handleClarity(post(answer({ test: true })), env(p, { FEEDS_ENV: "production" }), NOW);
    expect(answers(s)).toEqual([`private/clarity-test/2027-01-10/${hex(1)}.json`]);
    expect(answers(p)).toEqual([`private/clarity/2027-01-10/${hex(1)}.json`]);
    expect(JSON.parse(p.m.get(answers(p)[0]!)!)).not.toHaveProperty("test");
    // a tool's goes after a week, a reader's stays
    for (const b of [s, p]) await purgeTestReports(b, new Date("2027-01-25T09:25:00Z"));
    expect([answers(s).length, answers(p).length]).toEqual([0, 1]);
  });

  it("deletes the address counters when their day is over, never an answer; no counter is backed up", async () => {
    const b = new MemBucket();
    await handleClarity(post(answer()), env(b), NOW);
    await purgeLimits(b, new Date("2027-01-11T09:25:00Z"));
    expect([...b.m.keys()]).toEqual([`private/clarity/2027-01-10/${hex(1)}.json`]);
    expect(personalKind("private/clarity/limits/2027-01-10/x.json")).toBe("never");
    expect(personalKind("private/clarity-test/2027-01-10/x.json")).toBe("never");
  });
});

/** a WebP of these parts, as its bytes are laid out */
const webp = (...parts: [string, number][]) => {
  const le = (n: number) => [0, 8, 16, 24].map((s) => (n >> s) & 255), txt = (t: string) => [...t].map((c) => c.charCodeAt(0));
  const body = [...txt("WEBP"), ...parts.flatMap(([n, size]) => [...txt(n), ...le(size), ...Array<number>(size + (size % 2)).fill(7)])];
  return [...txt("RIFF"), ...le(body.length), ...body];
};
const b64 = (b: number[]) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); };

describe("a photo with an answer (T2171)", () => {
  it("is stored beside its answer, which only says that there is one", async () => {
    const b = new MemBucket(), pic = webp(["VP8 ", 33]);
    expect((await handleClarity(post(answer({ photo: b64(pic) })), env(b), NOW)).status).toBe(201);
    expect([[...b.photos.keys()], [...b.photos.values()][0]]).toEqual([[`private/clarity/2027-01-10/${hex(1)}.webp`], Uint8Array.from(pic)]);
    expect(JSON.parse(b.m.get(answers(b)[0]!)!).photo).toBe(true);
    expect(personalKind(`private/clarity/2027-01-10/${hex(1)}.webp`)).toBe("never");
  });
  it("is refused when it holds a place, a time or a camera, or is no whole WebP within the limit", () => {
    for (const ok of [webp(["VP8 ", 30]), webp(["VP8L", 30]), webp(["VP8X", 10], ["ICCP", 7], ["ALPH", 4], ["VP8 ", 30])]) expect(plainWebp(b64(ok))).toEqual(Uint8Array.from(ok));
    const good = webp(["VP8 ", 30]);
    const bad: unknown[] = [b64(webp(["VP8X", 10], ["VP8 ", 30], ["EXIF", 20])), b64(webp(["VP8 ", 30], ["XMP ", 20])), b64(webp(["VP8X", 10], ["ICCP", 8])), b64([...good, 1]), b64(good.slice(0, -2)),
      b64([0xff, 0xd8, 0xff, ...Array<number>(40).fill(1)]), "", "not base64!", 7, null, b64(webp(["VP8 ", CLARITY_LIMITS.photo]))];
    for (const photo of bad) expect([String(photo).slice(0, 40), validateClarity(answer({ photo }))]).toEqual([String(photo).slice(0, 40), { ok: false, error: "bad photo" }]);
    const largest = webp(["VP8 ", CLARITY_LIMITS.photo - 20]);
    expect([largest.length, JSON.stringify(answer({ photo: b64(largest) })).length < CLARITY_LIMITS.bytes, validateClarity(answer({ photo: b64(largest) })).ok]).toEqual([CLARITY_LIMITS.photo, true, true]);
  });
  it("has a limit a day from everyone; an answer without one still goes", async () => {
    const b = new MemBucket();
    b.m.set(totalKey("private/clarity/limits/photo-", "2027-01-10"), JSON.stringify({ day: "2027-01-10", n: CLARITY_PHOTOS_PER_DAY_TOTAL }));
    expect((await handleClarity(post(answer({ photo: b64(webp(["VP8 ", 30])) })), env(b), NOW)).status).toBe(429);
    expect([b.photos.size, (await handleClarity(post(answer()), env(b), NOW)).status]).toEqual([0, 201]);
    await purgeLimits(b, new Date("2027-01-11T09:25:00Z"));
    expect([...b.m.keys()].filter((k) => k.includes("/limits/"))).toEqual([]);
  });
  it("is shown with the run token alone", async () => {
    const b = new MemBucket(), e = { BUCKET: b, REPORT_SALT: "s", RUN_TOKEN: "right-token-right-token" } as never, pic = webp(["VP8 ", 30]);
    await handleClarity(post(answer({ photo: b64(pic) })), env(b), NOW);
    const ask = (path: string, token?: string) => worker.fetch(new Request(`https://w.example${path}`, token ? { headers: { Authorization: `Bearer ${token}` } } : {}), e);
    const path = `/clarity/photo/2027-01-10/${hex(1)}`, got = await ask(path, "right-token-right-token");
    expect([(await ask(path)).status, got.status, got.headers.get("Content-Type"), new Uint8Array(await got.arrayBuffer())]).toEqual([403, 200, "image/webp", Uint8Array.from(pic)]);
    expect([(await ask(`/clarity/photo/2027-01-10/${hex(2)}`, "right-token-right-token")).status, (await ask("/clarity/photo/../reports", "right-token-right-token")).status, (await ask("/clarity/photo/x", "right-token-right-token")).status]).toEqual([404, 404, 400]);
  });
});

describe("GET /clarity/list (T2171)", () => {
  it("lists answers since a day, newest first, and says what it could not read", async () => {
    const b = new MemBucket();
    for (const [i, day] of ["2027-01-08", "2027-01-09", "2027-01-10"].entries()) await handleClarity(post(answer({ id: hex(i), ...early })), env(b), new Date(`${day}T12:00:00Z`));
    b.m.set("private/clarity/2027-01-10/ffffffffffffffff.json", "{");
    const r = await listClarity(b, "2027-01-09");
    expect([r.answers.map((a) => a.id), r.next, r.skipped]).toEqual([[hex(2), hex(1)], null, 1]);
  });

  it("goes on from `next` until every answer is listed, and lists an id stored twice once", async () => {
    const b = new MemBucket();
    for (let i = 0; i < 5; i++) await handleClarity(post(answer({ id: hex(i), ...early })), env(b), new Date(`2027-01-0${i + 1}T12:00:00Z`));
    await handleClarity(post(answer({ id: hex(0), ...early })), env(b), NOW);   // sent again nine days later: a second copy, which the handler does not see
    expect(answers(b)).toHaveLength(6);
    const got: string[] = [];
    let before: string | null = null, pages = 0;
    do {
      const r = await listClarity(b, "2027-01-01", before, 2);
      got.push(...r.answers.map((a) => a.id)); before = r.next; pages++;
    } while (before && pages < 9);
    expect([got, pages]).toEqual([[4, 3, 2, 1, 0].map(hex), 3]);
    expect((await listClarity(b, "2027-01-02")).answers.map((a) => a.id)).not.toContain(hex(0));   // it came first before that day
  });

  it("is closed without the run token; a page elsewhere may POST", async () => {
    const e = { BUCKET: new MemBucket(), REPORT_SALT: "s", RUN_TOKEN: "right-token-right-token" } as never;
    const ask = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://w.example${path}`, init), e);
    expect((await ask("/clarity/list")).status).toBe(403);
    const auth = { headers: { Authorization: "Bearer right-token-right-token" } };
    expect(await (await ask("/clarity/list", auth)).json()).toEqual({ answers: [], next: null, skipped: 0 });
    expect((await ask("/clarity/list?since=2027-02-30", auth)).status).toBe(400);
    expect((await ask("/clarity/list?before=x", auth)).status).toBe(400);
    expect((await ask("/clarity", { method: "OPTIONS" })).status).toBe(204);
    expect((await ask("/clarity", { method: "GET" })).status).toBe(405);
  });
});
