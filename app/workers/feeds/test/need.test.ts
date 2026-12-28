// T1650 (owner 2026-12-22: "can we make the feed work emails more obvious when I need to act to avoid email fatigue"):
// the subject says ACTION or FYI, a digest goes out only on a day with something to act on, news waits for one email a
// week, and no trouble that lasts is ever told as news.
import { describe, expect, it } from "vitest";
import { compose, deliver, readState, WEEK_MS, type FeedEvent, type NotifyConfig } from "../src/events";
import { needOf, SHORT_MS } from "../src/need";
import { dfoEvents, healthEvents, sourceDownEvents } from "../src/index";
import { checkRunTiming, checkSourceRefresh } from "../src/runtiming";
import { cardEvents, type CardRun } from "../src/gauges/card/card";
import { undatableEvent } from "../src/inseason";
import { MemStore } from "./dfo.scenario";
import { errors, notDefects, repeats, reports } from "./digest.fixture";

const DAY = 86_400_000;
const at = (iso: string) => new Date(iso);
const gauge = (to: "ok" | "degraded" | "failing" | "stale", iso: string) =>
  healthEvents([{ job: "gauges", from: to === "ok" ? "degraded" : "ok", to, text: to === "ok" ? "Gauge feed is OK again" : `Gauge feed ${to}: source eccc-temperature` }], iso)[0]!;
const failedCard = async (iso: string) =>
  (await cardEvents({ get: async () => null } as never, { ok: true, listed: 400, failed: [{ station: "08JC001", error: "put: internal error" }] } as unknown as CardRun, () => false, iso))[0]!;

function world() {
  const store = new MemStore();
  const sent: string[] = [];
  const config: NotifyConfig = { emailTo: "o@example.com", emailFrom: "f@example.com", digest: true, digestHourUtc: 15,
                                 sendEmail: async (_f, _t, raw) => { sent.push(raw); } };
  const run = async (iso: string, events: FeedEvent[] = []) =>
    (await deliver(events, { store, config, fetch: async () => new Response("ok"), now: at(iso) })).messages;
  return { store, sent, run };
}

describe("does an event need the owner", () => {
  it("anything nobody marked is for him to act on: a new kind is never quiet by accident", () => {
    expect(needOf({ key: "odd:1", kind: "audit", title: "x", text: "x", at: "2026-12-01T00:00:00Z" } as unknown as FeedEvent)).toBe("act");
    for (const e of [reports.short, errors.sid]) expect(needOf(e)).toBe("act");
    for (const e of [notDefects, repeats]) expect(needOf(e)).toBe("fyi");
  });

  it("a feed's trouble is news only when the same feed came back after it", async () => {
    const bad = gauge("degraded", "2026-12-20T10:00:00Z"), ok = gauge("ok", "2026-12-20T11:00:00Z");
    expect(needOf(bad, [bad, ok])).toBe("fyi");
    expect(needOf(bad, [bad])).toBe("act");
    const again = gauge("failing", "2026-12-20T12:00:00Z");
    expect(needOf(again, [bad, ok, again])).toBe("act");
    const otherFeed = healthEvents([{ job: "dfo", from: "failing", to: "ok", text: "DFO OK again" }], "2026-12-20T13:00:00Z")[0]!;
    expect(needOf(again, [again, otherFeed])).toBe("act");
    const down: FeedEvent = { key: "source-down:gauges:eccc-temperature:2026-12-20T10:30:00Z", kind: "health", title: "gauges: eccc-temperature failed 3 runs in a row", text: "x", at: "2026-12-20T10:30:00Z" };
    expect([needOf(down, [down]), needOf(down, [down, ok])]).toEqual(["act", "fyi"]);
    // the key is the one the worker makes
    const made = sourceDownEvents("gauges", ["eccc-temperature"], { feeds: { gauges: { health: { sources: { "eccc-temperature": { consecutiveFailedRuns: 3, lastOk: null, lastError: null, hours: [] } } } } } } as never, "2026-12-20T10:30:00Z");
    expect(made[0]!.key).toBe(down.key);
  });

  it("(T1699) a source outage that is over says for how long, from its first failed run, and that it ended", async () => {
    const { foldHealth } = await import("../src/health");
    const run = (ok: number, fail: number) => ({ sources: { "rfc-forecast-layers": { ok, fail, errors: fail ? { http_5xx: fail } : {}, last: null } }, parts: {} }) as never;
    let h: Awaited<ReturnType<typeof foldHealth>>["health"] | undefined, down: string[] = [];
    const runs = ["08:00", "08:30", "09:00"].map((t) => `2026-12-20T${t}:00Z`);
    for (const t of runs) ({ health: h, newlyDown: down } = foldHealth(h, run(0, 1), t));
    expect(down).toEqual(["rfc-forecast-layers"]);
    const e = sourceDownEvents("gauges", down, { feeds: { gauges: { health: h } } } as never, runs[2]!)[0]!;
    const ok = gauge("ok", "2026-12-20T13:00:00Z");
    expect(compose([e, ok], true)[0]!.subject).toContain("Gauge feed source rfc-forecast-layers down for 5 h, then working again");
    ({ health: h } = foldHealth(h, run(1, 0), "2026-12-20T13:00:00Z"));
    expect(h!.sources["rfc-forecast-layers"]!.failingSince).toBeUndefined();
  });

  it("run timing: a run the worker started needs nothing; one it could not start does, and says its own name", async () => {
    const env = (status: number) => ({ e: { GITHUB_DISPATCH_TOKEN: "t" }, f: async () => (status === 204 ? new Response(null, { status }) : new Response("no such input", { status })) });
    const none = { get: async () => null };
    for (const [status, need, tag] of [[204, "fyi", "FYI"], [422, "act", "ACTION"]] as const) {
      const { e, f } = env(status);
      const ev = (await checkSourceRefresh(e, f, none, new MemStore(), at("2026-12-07T10:40:00Z")))!;
      expect(needOf(ev)).toBe(need);
      const [m] = compose([ev], false);
      expect(m!.subject).toBe(`${tag} [staging] ${status === 204 ? "Refreshing the run timing sources (2026-12)" : "Run timing sources: the 2026-12 refresh could not be started"}`);
      expect(m!.text + m!.html).not.toContain("undefined");
    }
    const list = async (u: string) => (u.includes("open.canada.ca")
      ? Response.json({ result: { resources: [{ name: "All Areas NuSEDS_20261201.zip" }] } }) : new Response(null, { status: 204 }));
    const nuseds = (await checkRunTiming({ GITHUB_DISPATCH_TOKEN: "t" }, list, none, new MemStore(), at("2026-12-07T10:40:00Z")))!;
    expect(compose([nuseds], false)[0]!.subject).toBe("FYI [staging] New NuSEDS 20261201 — refresh run timing");
    // two at once: neither is lost
    const refused = (await checkSourceRefresh(env(422).e, env(422).f, none, new MemStore(), at("2026-12-07T10:40:00Z")))!;
    const both = compose([nuseds, { ...refused, need: undefined }], false)[0]!;
    expect(both.subject).toBe("ACTION [staging] New NuSEDS 20261201 — refresh run timing; Run timing sources: the 2026-12 refresh could not be started");
  });

  it("the site banner on DFO's pages is news; a notice the app cannot date is his", () => {
    const [site] = dfoEvents([{ key: "dfo-site:x", text: "DFO: Canada.ca site notice", urgent: false, data: { region: "site", kind: "site", site: [], affects: "Canada.ca site notice" } }], "2026-12-11T00:00:00Z");
    expect(needOf(site!)).toBe("fyi");
    const [undated] = undatableEvent([{ section: "Region 4", water: "Elk River", change: "No fishing July 1 to July 5 and August 1 to August 9", effective: "" }] as never, "2026-12-11T00:00:00Z");
    expect(needOf(undated!)).toBe("act");
  });
});

describe("when an email goes out", () => {
  it("news alone waits: nothing on the day, ONE email after a week, marked FYI, with every event in it", async () => {
    const { run, sent, store } = world();
    for (let d = 0; d < 7; d++) {
      const day = new Date(Date.parse("2026-12-01T10:00:00Z") + d * DAY).toISOString();
      expect(await run(day, [await failedCard(day), ...(d === 2 ? [gauge("degraded", day), gauge("ok", day.replace("T10", "T11"))] : [])])).toEqual([]);
      expect(await run(day.replace("T10", "T15"))).toEqual([]);
    }
    const [m, ...more] = await run("2026-12-08T15:05:00Z");
    expect(more).toEqual([]);
    expect(m!.subject).toBe("FYI [staging] Nothing to do: news of the week");
    expect(m!.keys).toHaveLength(9);
    expect(m!.text).toMatch(/^News of the week\n=+\n\nNothing to do\. This is only for your information\.\n/);
    expect(m!.text).toContain("Gauge feed: 1 problem, and it ended by itself after 60 min");
    for (let d = 1; d <= 7; d++) expect(m!.text).toContain(`2026-12-0${d}: 08JC001. put: internal error`);
    expect(sent).toHaveLength(1);
    expect((await readState(store)).pending).toEqual([]);
    expect(WEEK_MS).toBe(7 * DAY);
  });

  it("something to act on goes out the same day, first; the news waiting goes with it, last", async () => {
    const { run } = world();
    await run("2026-12-01T10:00:00Z", [await failedCard("2026-12-01T10:00:00Z")]);
    await run("2026-12-02T10:00:00Z", [reports.short]);
    const [m] = await run("2026-12-02T15:05:00Z");
    expect(m!.subject).toBe("ACTION [staging] 1 problem report from the app");
    expect(m!.text.indexOf("1. Read 1 problem report")).toBeLessThan(m!.text.indexOf("Vedder River"));
    expect(m!.text.indexOf("Vedder River")).toBeLessThan(m!.text.indexOf("News: nothing to do"));
    expect(m!.text).toContain("08JC001");
  });

  it("a gauge trouble that has not ended is ACTION, never told beside 'working again'", async () => {
    const { run } = world();
    await run("2026-12-02T13:05:00Z", [gauge("ok", "2026-12-02T13:05:00Z")]);
    await run("2026-12-02T14:35:00Z", [gauge("failing", "2026-12-02T14:35:00Z")]);
    const [m] = await run("2026-12-02T15:05:00Z");
    expect(m!.subject).toBe("ACTION [staging] Gauge feed failing");
    expect(m!.text).toContain("Gauge feed: came back, then had trouble again (above)");
    expect(m!.text).not.toContain("working again");
  });

  it("a trouble that lasted long is ACTION even when it is over, and says how long; a short one is news", async () => {
    const { run } = world();
    await run("2026-12-02T15:05:00Z", [reports.short]);
    expect(await run("2026-12-02T15:35:00Z", [gauge("failing", "2026-12-02T15:35:00Z")])).toEqual([]); // the day's email went out
    await run("2026-12-03T14:35:00Z", [gauge("ok", "2026-12-03T14:35:00Z")]);
    const [m] = await run("2026-12-03T15:05:00Z");
    expect(m!.subject).toBe("ACTION [staging] Gauge feed failing for 23 h, then working again");
    expect(SHORT_MS).toBe(3 * 3600_000);
  });

  it("the week's news does not use up the day's email: a failure after it still goes out that day", async () => {
    const { run } = world();
    await run("2026-12-01T10:00:00Z", [await failedCard("2026-12-01T10:00:00Z")]);
    expect((await run("2026-12-08T15:05:00Z"))[0]!.subject).toBe("FYI [staging] Nothing to do: news of the week");
    expect((await run("2026-12-08T15:35:00Z", [gauge("failing", "2026-12-08T15:35:00Z")]))[0]!.subject).toBe("ACTION [staging] Gauge feed failing");
  });

  it("many share pictures failing in one run is ACTION; a few are news", async () => {
    const run = (n: number) => ({ ok: true, listed: 400, failed: Array.from({ length: n }, (_, i) => ({ station: `S${i}`, error: "x" })) }) as unknown as CardRun;
    const need = async (n: number) => needOf((await cardEvents({ get: async () => null } as never, run(n), () => false, "2026-12-01T00:00:00Z"))[0]!);
    expect([await need(24), await need(40), await need(41)]).toEqual(["fyi", "fyi", "act"]);
  });

  it("a run timing run that was started and did not finish is ACTION, told again each week", async () => {
    const store = new MemStore();
    const web = async (u: string) => (u.includes("open.canada.ca")
      ? Response.json({ result: { resources: [{ name: "All Areas NuSEDS_20261201.zip" }] } }) : new Response(null, { status: 204 }));
    const look = async (day: string) => (await checkRunTiming({ GITHUB_DISPATCH_TOKEN: "t" }, web, { get: async () => null }, store, at(`${day}T10:40:00Z`)))!;
    const evs = [await look("2026-12-07"), await look("2026-12-14"), await look("2026-12-21")];
    expect(evs.map((e) => [e.key, needOf(e)])).toEqual([["runtiming:20261201", "fyi"],
      ["runtiming:20261201:unfinished:2026-12-14", "act"], ["runtiming:20261201:unfinished:2026-12-21", "act"]]);
    expect(compose([evs[2]!], false)[0]!.subject).toBe("ACTION [staging] Run timing: the run for NuSEDS 20261201 did not finish");
  });

  it("a whole DFO feed failing is still emailed at once; an urgent kind's news is not", async () => {
    const { run } = world();
    const dfo = healthEvents([{ job: "dfo", from: "ok", to: "failing", text: "DFO salmon feed FAILED 2 run(s) in a row" }], "2026-12-02T03:00:00Z");
    const twice: FeedEvent = { key: "inseason-duplicate:x", kind: "inseason", need: "fyi", title: "1 in-season row is printed twice", text: "x", at: "2026-12-02T03:00:00Z" };
    const ms = await run("2026-12-02T03:00:00Z", [...dfo, twice]);
    expect(ms.map((m) => m.subject)).toEqual(["ACTION [staging] DFO salmon feed failing"]);
  });

  it("an email that fails to send keeps everything it held, and records nothing as told", async () => {
    const { store } = world();
    const bad = gauge("failing", "2026-12-02T14:35:00Z");
    const r = await deliver([reports.short, bad], { store, config: { digest: true, emailTo: "o@example.com", emailFrom: "f@example.com", sendEmail: async () => { throw new Error("down"); } },
                                                    fetch: async () => new Response("ok"), now: at("2026-12-02T15:05:00Z") });
    expect(r.failed).toBe(1);
    const st = await readState(store);
    expect(st.pending.map((e) => e.key).sort()).toEqual([bad.key, reports.short.key].sort());
    expect(st.told).toEqual({});
  });
});
