import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFeedGate, resolveAppVersion, setFailureSink, STOCKING_FEED_FORMAT } from "@app/core";
import { httpStocking } from "./stocking";

const index = (checkedAt: string, qty = 500, more: object = {}) => JSON.stringify({
  format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt, newest: "2026-12-07",
  lakes: { "wbk:1": { rows: [["2026-12-07", "RB", "Yearling", qty, 20, "2026-12-08"]] } }, ...more });
const OLD = index("2026-12-23T15:05:00Z", 100), NEW = index("2026-12-24T15:05:00Z", 200);
const store = (text: string | null = null) => { const s = { text, read: () => s.text, write: (t: string) => { s.text = t; } }; return s; };
const answers = (...rs: (Response | Error)[]) => vi.fn(async () => { const r = rs.length > 1 ? rs.shift()! : rs[0]!; if (r instanceof Error) throw r; return r.clone(); }) as unknown as typeof fetch;
const qty = (f: { lakes: Readonly<Record<string, { rows: readonly (readonly unknown[])[] }>> } | null) => f?.lakes["wbk:1"]!.rows[0]![3] ?? null;

let reported: string[] = [];
let undo = () => {};
beforeEach(() => { reported = []; undo = setFailureSink((e) => { reported.push(String((e as Error).message)); }); });
afterEach(() => undo());

describe("(T200) the stocking feed over HTTP", () => {
  it("answers the newest and keeps it; the copy on the device is answered at once", async () => {
    const s = store(OLD), src = httpStocking("https://x/feeds/stocking/", s, answers(new Response(NEW)));
    expect(qty(src.kept())).toBe(100);
    expect(qty(await src.latest())).toBe(200);
    expect(s.text).toBe(NEW);
    expect(reported).toEqual([]);
  });

  it("NO FILE YET (404): nothing, and nothing is reported; a copy already kept still answers", async () => {
    const gone = () => answers(new Response("", { status: 404 }));
    expect(await httpStocking("https://x", store(), gone()).latest()).toBeNull();
    expect(qty(await httpStocking("https://x", store(OLD), gone()).latest())).toBe(100);
    expect(reported).toEqual([]);
  });

  it("a failed fetch leaves the copy, is reported, and is asked again at once, not in an hour", async () => {
    const f = answers(new Response("", { status: 500 }), new Response(NEW)), src = httpStocking("https://x", store(OLD), f);
    expect(qty(await src.latest())).toBe(100);
    expect(src.lost()).toBe(true);
    expect(reported).toEqual(["stocking index.json: HTTP 500"]);
    expect(qty(await src.latest())).toBe(200);
  });

  it("(T2211) Try again after a loss gives up an ask that hangs and sends a new one; the old one's end says nothing", async () => {
    let n = 0;
    const f = ((_: string, i?: RequestInit) => ++n === 1 ? Promise.resolve(new Response("", { status: 500 }))
      : n === 2 ? new Promise((__, no) => { i!.signal!.addEventListener("abort", () => no(new Error("aborted"))); }) : Promise.resolve(new Response(NEW))) as unknown as typeof fetch;
    const src = httpStocking("https://x", store(), f);
    await src.latest();
    const hangs = src.latest();
    void src.latest();
    expect(n).toBe(2);                                  // without it the next ask joins the one that hangs
    src.resend();
    expect(qty(await src.latest())).toBe(200);
    await hangs;
    expect([n, src.lost(), reported]).toEqual([3, false, ["stocking index.json: HTTP 500"]]);
  });

  it("a damaged copy, or one of another shape, is said once and nothing of it is shown", () => {
    for (const [text, why] of [["{", /JSON/], [index("2026-12-24T15:05:00Z", 1, { format: "stocking-feed/9" }), /^the kept stocking index: not a readable stocking-feed\/1 feed \(format stocking-feed\/9\)$/]] as const) {
      reported = [];
      const src = httpStocking("https://x", store(text), answers(new Response(NEW)));
      expect([src.kept(), src.kept(), reported.length]).toEqual([null, null, 1]);
      expect(reported[0]).toMatch(why);
    }
  });

  it("rows it cannot read are reported; a copy that cannot be kept is reported and the feed still answers", async () => {
    const row = (d: string, kind: string) => [d, kind, "Yearling", 200, 20, "2026-12-08"];
    const odd = index("2026-12-24T15:05:00Z", 200, { lakes: { "wbk:1": { rows: [row("2026-12-07", "RB"), row("2025-12-07", "XX")] } } });
    const full = { read: () => null, write: () => { throw new Error("no room"); } };
    expect(qty(await httpStocking("https://x", full, answers(new Response(odd))).latest())).toBe(200);
    expect(reported).toEqual(["stocking index.json: 1 rows unreadable, dropped", "no room"]);
  });

  it("another format never replaces the copy", async () => {
    const s = store(OLD), src = httpStocking("https://x", s, answers(new Response(index("2026-12-24T15:05:00Z", 200, { format: "stocking-feed/9" }))));
    expect(qty(await src.latest())).toBe(100);
    expect(s.text).toBe(OLD);
    expect(reported).toEqual(["stocking index.json: not a readable stocking-feed/1 feed (format stocking-feed/9)"]);
  });

  it("an index for a newer app: the copy answers and only the gate says so", async () => {
    const gate = createFeedGate(resolveAppVersion({ version: "1.1.0" }));
    const src = httpStocking("https://x", store(OLD), answers(new Response(index("2026-12-24T15:05:00Z", 200, { minAppVersion: "9.0.0" }))), { gate });
    expect(qty(await src.latest())).toBe(100);
    expect([gate.needs(), reported]).toEqual(["9.0.0", []]);
  });

  it("an older copy from a cache on the way does not replace a newer one", async () => {
    expect(qty(await httpStocking("https://x", store(NEW), answers(new Response(OLD))).latest())).toBe(200);
  });

  it("a tapped alert's look takes the newer copy the check left on the phone, and asks the server again within the hour", async () => {
    const held = store(OLD), f = answers(new Response(OLD)), src = httpStocking("https://x", held, f, { now: () => 0 }), heard = vi.fn();
    const off = src.subscribe!(heard);
    expect(qty(await src.latest())).toBe(100);
    held.write(store(NEW).read()!);
    src.look!();
    expect([qty(src.kept()), src.looks!(), heard.mock.calls.length]).toEqual([200, 1, 1]);
    expect(qty(await src.latest())).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
    held.write(store(OLD).read()!);   // an older copy never takes a newer one's place
    off(); src.look!();
    expect([qty(src.kept()), heard.mock.calls.length]).toEqual([200, 1]);
  });

  it("is asked once an hour, and an unchanged file answers the same object", async () => {
    let t = 0;
    const f = answers(new Response(NEW)), src = httpStocking("https://x", store(), f, { now: () => t });
    const first = await src.latest();
    t = 59 * 60_000;
    expect(await src.latest()).toBe(first);
    expect(f).toHaveBeenCalledTimes(1);
    t = 61 * 60_000;
    expect(await src.latest()).toBe(first);
    expect(f).toHaveBeenCalledTimes(2);
  });
});
