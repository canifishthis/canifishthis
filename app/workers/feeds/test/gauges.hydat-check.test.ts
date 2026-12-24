// T1066 (W46): the HYDAT release check REPORTS a failure. The listing is read in Python (fetch_data.hydat_listing_release)
// and here (hydatListing); the notices are the worker's alone (maintenanceNotices). ONE committed fixture pins them
// (AGENTS 40), test/fixtures/hydat-check-cases.json, which pipeline/tests/test_t1066_hidden_failures.py reads too.
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gaugeEvents } from "../src/index";
import type { Fetch } from "../src/io";
import { key, message } from "../src/notify";
import { HYDAT_CHECK, hydatListing, maintenanceNotices, runGauges } from "../src/gauges/publish";
import { dirStore, fixtureFetch, loadRecording } from "../parity/gauges/node";

const FIX = join(__dirname, "fixtures/gauges");
const CASES = JSON.parse(readFileSync(join(__dirname, "fixtures/hydat-check-cases.json"), "utf-8"));

const serving = (c: { status: number; body: string }): Fetch =>
  (async () => {
    if (c.status === 0) throw new TypeError("connection refused");
    return new Response(c.body, { status: c.status });
  }) as unknown as Fetch;

describe("the listing read answers the shared cases", () => {
  for (const c of CASES.listing)
    it(c.name, async () => {
      const got = await hydatListing(serving(c));
      if ("latest" in c.want) return expect(got).toEqual({ latest: c.want.latest });
      expect("error" in got).toBe(true);
      const e = (got as { error: string }).error;
      expect(e.startsWith(c.want.errorStartsWith)).toBe(true);
      expect(e).toContain(c.want.errorContains);
    });
});

describe("the notices are the shared cases", () => {
  for (const c of CASES.notices)
    it(c.name, () => {
      const i = c.input;
      expect(maintenanceNotices({ release: i.release, latest: i.latest, drift: null, previous: i.previous, at: i.at, checkError: i.checkError })).toEqual(c.want);
    });
});

describe("the owner is told once", () => {
  const n = CASES.notices[0].want[0];
  it("gaugeEvents maps the notice to one event keyed by the failure, naming the cause", () => {
    const evs = gaugeEvents([n], "2026-12-07T18:00:00.000Z");
    expect(evs).toHaveLength(1);
    expect(evs[0]!.key).toBe("hydat-check:failed 2026-12-07");
    expect(evs[0]!.text).toContain("HTTP 500");
    expect(evs[0]!.title).toMatch(/HYDAT release check is failing/);
  });
  it("the FEED_NOTIFY_URL words and key are Python's (notify.py)", () => {
    expect(key(n)).toBe("hydat-check:failed 2026-12-07");
    expect(message(n)).toContain("The HYDAT release check failed (");
    expect(message(n)).toContain("HTTP 500");
  });
});

describe("a failed check in a whole run", () => {
  function seeded(): string {
    const dir = mkdtempSync(join(tmpdir(), "gauges-hydat-check-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    return dir;
  }
  const failing = (inner: Fetch): Fetch => (async (url: string, init?: RequestInit) =>
    String(url).includes("hydrometrics/www/") ? new Response("down", { status: 503 }) : inner(url, init)) as unknown as Fetch;

  it("is reported, carried on, and NOT cached as 'no release': the next run asks again", async () => {
    const rec = loadRecording(FIX);
    const dir = seeded();
    const feed = dirStore(join(dir, "feed"));
    const priv = dirStore(join(dir, "priv"));
    const lines: string[] = [];
    const base = { feed, priv, now: new Date(rec.now), roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), sleep: async () => {}, log: (l: string) => lines.push(l) };
    const s = await runGauges({ ...base, fetch: failing(fixtureFetch(rec).fetch) });
    expect(s.latestError).toMatch(/^could not read the HYDAT listing .*: HTTP 503$/);
    expect(s.latest).toBeNull();
    expect(s.maintenance.some((n) => n.kind === "hydat-check" && n.cause === s.latestError)).toBe(true);
    expect(JSON.parse((await feed.get("index.json"))!).hydat.checkError).toBe(s.latestError);
    expect(lines.some((l) => l.includes("HYDAT release check FAILED: could not read the HYDAT listing"))).toBe(true);
    expect(await priv.get(HYDAT_CHECK)).toBeNull();                     // not cached: no "no release" for a day
    // the next run, the listing back: it asks again, answers, caches, and the notice is gone
    const s2 = await runGauges({ ...base, fetch: fixtureFetch(rec).fetch });
    expect(s2.latestError).toBeNull();
    expect(s2.maintenance.some((n) => n.kind === "hydat-check")).toBe(false);
    expect(JSON.parse((await priv.get(HYDAT_CHECK))!).latest).toBe(s2.latest);
    expect(JSON.parse((await feed.get("index.json"))!).hydat.checkError).toBeUndefined();
  });
});
