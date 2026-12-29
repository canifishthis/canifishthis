/** (T2128) With the gauge job dead, the daily email still goes out in winter, when every other job runs before its hour. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import worker from "../src/index";
import { MemBucket } from "./membucket";
import { FEED_FORMAT } from "../src/inseason";
import { INSEASON_LINKS_FORMAT } from "../../../packages/core/src/inseason";
const PAGE = readFileSync(join(__dirname, "fixtures/inseason/page-2026-10-28.html"), "utf-8");
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const HOOK = "https://hook.example/x";
it("a gauge job that is killed on every run in December is told by email", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.spyOn(console, "log").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {});
  const mails: string[] = [];
  vi.stubGlobal("fetch", async (u: string, i?: RequestInit) => {
    if (String(u) === HOOK) { mails.push(`${new Date().toISOString()} ${String(i?.body).split("\n")[0]}`); return new Response("ok"); }
    if (String(u).includes("gov.bc.ca")) return new Response(PAGE);
    return new Response("x", { status: 500 });
  });
  const b = new MemBucket();
  b.m.set("feeds/inseason/index.json", JSON.stringify({ format: FEED_FORMAT, rows: [], removed: [] }));
  b.m.set("feeds/inseason/matches.json", JSON.stringify({ format: INSEASON_LINKS_FORMAT, notices: {} }));
  const env = { BUCKET: b, RUN_TOKEN: "t", FEED_NOTIFY_URL: HOOK, NOTIFY_DIGEST: "daily", FEEDS_ENV: "production", STOCKING_LIVE: "off" } as never;
  const at = async (iso: string, cron: string) => { vi.setSystemTime(new Date(iso)); const ps: Promise<unknown>[] = []; await worker.scheduled({ cron }, env, { waitUntil: (p) => { ps.push(p); } }); await Promise.all(ps); };
  // day 0: in-season first look; then the status says the gauges last ran well on Dec 1, 14:35, and never again (killed runs write nothing)
  await at("2026-12-01T14:45:00Z", "45 14 * 1-5,11-12 *");
  const st = JSON.parse(b.m.get("private/feeds/status.json")!);
  const good = "2026-12-01T14:35:00.000Z";
  st.feeds.gauges = { job: "gauges", cadenceMin: 30, lastRun: { at: good, ok: true, wallMs: 1, cpuMs: null, counts: {}, held: [], error: null, meter: null }, lastSuccess: good, lastError: null, failures: 0, state: "ok", announced: "ok", checkedAt: good };
  b.m.set("private/feeds/status.json", JSON.stringify(st));
  mails.length = 0;
  for (let d = 2; d <= 31; d++) {
    const day = `2026-12-${String(d).padStart(2, "0")}`;
    if (new Date(`${day}T00:00:00Z`).getUTCDay() === 1) await at(`${day}T10:40:00Z`, "40 10 * * 1");
    await at(`${day}T11:10:00Z`, "10 11 * * *");
    await at(`${day}T14:45:00Z`, "45 14 * 1-5,11-12 *");
    await at(`${day}T15:30:00Z`, "30 15 * * *");
    for (let h = 0; h < 24; h += 6) { await at(`${day}T${String(h).padStart(2, "0")}:20:00Z`, "20 * * * *"); await at(`${day}T${String(h).padStart(2, "0")}:50:00Z`, "50 * * * *"); }
  }
  // MUTATION: the outbox not opened by the hourly :20 job -> no email in 30 days
  expect(mails.length).toBeGreaterThan(0);
  expect(mails[0]).toMatch(/^2026-12-0[23]T/);
  expect(mails.join("\n")).toMatch(/Gauge/i);
});
