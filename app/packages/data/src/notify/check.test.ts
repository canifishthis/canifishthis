import { describe, expect, it, vi } from "vitest";
import {
  ALERT_SILENT_TELL_MS, alertCannotRing, alertLine, alertListLine, FeedNeedsNewerApp, localStamp, NOTIFY_WORDS, percentileByDay, setFailureSink, type Band,
  type GaugeAlertRule,
} from "@app/core";
import type { Manifest } from "../manifest";
import type { ObsFile } from "../feed/history";
import { runBackgroundCheck, updateReadyFor, type CheckDeps, type Notice, type NotifyKind } from "./check";
import {
  createNotifySettings, dismissRefused, noteHeld, notifyActive, putRule, removeRule, setNotifyOn, setRuleOn, setUpdateReady, NOTIFY_DEFAULT,
  type NotifyState,
} from "./settings";

const T0 = Date.parse("2026-11-05T12:00:00-07:00");
const rule: GaugeAlertRule = {
  id: "r1", station: "08MH001", stationName: "Vedder Crossing", quantity: "discharge", direction: "above",
  threshold: { kind: "value", value: 50 }, on: true, water: { item: "w1", name: "Chilliwack River" }, createdAt: T0,
};
/** A reading as the feed writes it (local time with its offset), `minutes` after T0. */
const stamp = (minutes: number) => {
  const d = new Date(T0 + minutes * 60_000 - 7 * 3_600_000);
  return `${d.toISOString().slice(0, 19)}-07:00`;
};
const obs = (v: number | null, minutes = 0): ObsFile => ({
  fetchedAt: new Date(T0).toISOString(),
  stations: { "08MH001": [[stamp(minutes), 1.1, v]] },
});
const manifest = (release: string, minAppVersion: string | null = null) =>
  ({ data_release: release, minAppVersion }) as unknown as Manifest;
const offline = () => Object.assign(new TypeError("Network request failed"));

function memory(init: NotifyState | null = null) {
  let text: string | null = init ? JSON.stringify(init) : null;
  return { read: () => text, write: (t: string) => { text = t; } };
}

function harness(state: Partial<NotifyState>, o: { obs?: () => Promise<ObsFile>; manifest?: () => Promise<Manifest>;
                                                    notify?: (n: Notice) => Promise<void>;
                                                    latestApp?: () => Promise<unknown> } = {}) {
  const settings = createNotifySettings(memory({ ...NOTIFY_DEFAULT, ...state }));
  const told: Notice[] = [];
  let clock = T0;
  const deps: CheckDeps = {
    settings,
    obs: o.obs ?? (async () => obs(40)),
    stocking: async () => null,
    manifest: o.manifest ?? (async () => manifest("r-1")),
    notify: o.notify ?? (async (n) => { told.push(n); }),
    latestApp: o.latestApp ?? null,
    appVersion: { version: "0.5.0", build: 8 } as never,
    now: () => clock,
  };
  return { settings, told, deps, tick: (ms: number) => { clock += ms; } };
}

describe("the background check (T234)", () => {
  it("fires a gauge alert once per crossing, re-armed past the margin, and logs every run", async () => {
    let v = 40;
    const h = harness({ on: true, rules: [rule] }, { obs: async () => obs(v, (h.deps.now() - T0) / 60_000) });
    for (const [next, min] of [[40, 15], [55, 15], [60, 15], [49.5, 15], [52, 15], [30, 15], [57, 15], [30, 630], [56, 15]] as const) {
      v = next;
      await runBackgroundCheck(h.deps);
      h.tick(min * 60_000);
    }
    // 55 crosses; 60 stays above; 49.5 is inside the 1 m³/s margin, so 52 is no crossing; 30 re-arms; (T1996) 57 crosses in the 12 quiet
    // hours; 56, 12 hours after the first, crosses again
    expect(h.told.map((n) => [n.title, n.body])).toEqual([
      ["Chilliwack River: flow went up", "Now 55 m³/s (12:15 PT). That is above your line of 50 m³/s. Gauge: Vedder Crossing."],
      ["Chilliwack River: flow went up", "Now 56 m³/s (00:15 PT). That is above your line of 50 m³/s. Gauge: Vedder Crossing."],
    ]);
    expect(h.told[0]!.data).toEqual({ kind: "gauge", rule: "r1", station: "08MH001", item: "w1" });
    expect(h.settings.read().runs.map((r) => r.result))
      .toEqual(["nothing to tell", "1 alert", "nothing to tell", "nothing to tell", "nothing to tell", "nothing to tell", "nothing to tell", "nothing to tell", "1 alert"]);
    expect(h.settings.read().ruleState.r1).toMatchObject({ past: true, value: 56, firedAt: T0 + 735 * 60_000, rang: 56 });
  });

  it("two alerts on one water each fire on their own crossing (no shared cadence)", async () => {
    let v = 40;
    const low = { ...rule, id: "r2", threshold: { kind: "value" as const, value: 45 } };
    const h = harness({ on: true, rules: [rule, low] }, { obs: async () => obs(v, (h.deps.now() - T0) / 60_000) });
    for (const next of [40, 55]) { v = next; await runBackgroundCheck(h.deps); h.tick(15 * 60_000); }
    expect(h.told.map((n) => (n.data as { rule: string }).rule)).toEqual(["r1", "r2"]);
    expect(h.settings.read().runs.at(-1)!.result).toBe("2 alerts");
  });

  it("a percentile alert crosses that day's line, read from the alert's own per-day line (no release needed)", async () => {
    // the envelope is the same every day: the median is 40, the 75th 60
    const yearBand = Array.from({ length: 366 }, (): Band => [10, 20, 40, 60, 80]);
    const p75: GaugeAlertRule = { ...rule, id: "p", stationName: "Cowichan R. at Lake Cowichan", water: { item: "w9", name: "Cowichan River" },
                                  threshold: { kind: "percentile", pct: 75, byDay: percentileByDay(yearBand, 75) } };
    let v = 50;
    const h = harness({ on: true, rules: [p75] }, { obs: async () => obs(v, (h.deps.now() - T0) / 60_000) });
    await runBackgroundCheck(h.deps);
    h.tick(15 * 60_000);
    v = 61.2;
    await runBackgroundCheck(h.deps);
    expect(h.told.map((n) => n.body)).toEqual(["Now 61.2 m³/s (12:15 PT). That is higher than on 7 of 10 days for Nov 5. Gauge: Cowichan R. at Lake Cowichan."]);
  });

  it("a percentile alert on a day its line has none is not evaluated, nothing reported", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    try {
      const yearBand = Array.from({ length: 366 }, (_, i): Band | null => (i === 308 ? null : [10, 20, 40, 60, 80]));   // Nov 5 = day 309
      const p: GaugeAlertRule = { ...rule, threshold: { kind: "percentile", pct: 50, byDay: percentileByDay(yearBand, 50) } };
      const h = harness({ on: true, rules: [p], ruleState: { r1: { past: false, at: "x", value: 1 } } }, { obs: async () => obs(99) });
      await runBackgroundCheck(h.deps);
      expect([h.told, sink.mock.calls, h.settings.read().ruleState.r1]).toEqual([[], [],
        { past: false, at: "x", value: 1, seenAt: stamp(0), skipped: "no-record", skippedSince: T0 }]);
    } finally { undo(); }
  });

  it("an alert switched off is not checked (nothing fetched for it)", async () => {
    const o = vi.fn(async () => obs(90));
    const h = harness({ on: true, rules: [{ ...rule, on: false }] }, { obs: o });
    await runBackgroundCheck(h.deps);
    expect([o.mock.calls.length, h.settings.read().runs.at(-1)!.result]).toEqual([0, "no alerts set"]);
  });

  it("offline is silent: nothing raised, nothing reported, the run logged 'offline'", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    try {
      const h = harness({ on: true, updateReady: true, held: "r-0", rules: [rule] },
                        { obs: async () => { throw offline(); }, manifest: async () => { throw offline(); } });
      const r = await runBackgroundCheck(h.deps);
      expect(r.offline).toBe(true);
      expect(h.told).toEqual([]);
      expect(sink).not.toHaveBeenCalled();
      expect(h.settings.read().runs.at(-1)!.result).toBe("offline");
    } finally { undo(); }
  });

  it("(T676 item 2) a gauge feed for a newer app: nothing raised, nothing reported, the run says the alerts wait", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    try {
      const h = harness({ on: true, rules: [rule] }, { obs: async () => { throw new FeedNeedsNewerApp("gauges", "0.9.0"); } });
      const r = await runBackgroundCheck(h.deps);
      expect([r.failed, h.told, sink.mock.calls.length]).toEqual([[], [], 0]);
      expect(h.settings.read().runs.at(-1)!.result).toBe(NOTIFY_WORDS.run.appTooOld);
    } finally { undo(); }
  });

  it("a failure that is not the network is reported and logged, never thrown", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    try {
      const h = harness({ on: true, rules: [rule] }, { obs: async () => { throw new Error("obs.json: HTTP 500"); } });
      await runBackgroundCheck(h.deps);
      expect(sink).toHaveBeenCalledTimes(1);
      expect(h.settings.read().runs.at(-1)!.result).toBe("failed: obs.json: HTTP 500");
    } finally { undo(); }
  });

  it("a notification that could not be raised is raised by the next run", async () => {
    const undo = setFailureSink(() => {});
    try {
      let refuse = true;
      const h = harness({ on: true, rules: [rule], ruleState: { r1: { past: false, at: "x", value: 40 } } },
                        { obs: async () => obs(60), notify: async (n) => { if (refuse) throw new Error("no channel"); h.told.push(n); } });
      await runBackgroundCheck(h.deps);
      expect(h.told).toEqual([]);
      refuse = false;
      await runBackgroundCheck(h.deps);
      expect(h.told).toHaveLength(1);
    } finally { undo(); }
  });

  it("stale or missing gauge data fires nothing and reports nothing", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    try {
      const h = harness({ on: true, rules: [rule], ruleState: { r1: { past: false, at: "x", value: 40 } } },
                        { obs: async () => obs(90, -10 * 60) });
      await runBackgroundCheck(h.deps);
      const m = harness({ on: true, rules: [rule], ruleState: { r1: { past: false } } },
                        { obs: async () => ({ fetchedAt: "", stations: {} }) });
      await runBackgroundCheck(m.deps);
      expect([h.told, m.told, sink.mock.calls]).toEqual([[], [], []]);
    } finally { undo(); }
  });

  it("nothing is fetched while notifications are off (opt-in)", async () => {
    const o = vi.fn(async () => obs(90));
    const m = vi.fn(async () => manifest("r-2"));
    const h = harness({ on: false, updateReady: true, held: "r-1", rules: [rule] }, { obs: o, manifest: m });
    await runBackgroundCheck(h.deps);
    expect([o.mock.calls.length, m.mock.calls.length, h.told.length]).toEqual([0, 0, 0]);
    expect(h.settings.read().runs.at(-1)!.result).toBe("no alerts set");
  });
});

describe("new data ready, once per release (T234)", () => {
  it("told once for a new release, not again for the same one; again for the next", async () => {
    let rel = "r-2";
    const h = harness({ on: true, updateReady: true, held: "r-1" }, { manifest: async () => manifest(rel) });
    await runBackgroundCheck(h.deps);
    await runBackgroundCheck(h.deps);
    rel = "r-3";
    await runBackgroundCheck(h.deps);
    expect(h.told.map((n) => n.data)).toEqual([{ kind: "update", release: "r-2" }, { kind: "update", release: "r-3" }]);
    expect(h.told[0]).toMatchObject({ channel: "updates", title: "New regulations data is ready", body: "Open the app to update." });
  });

  it("the decision: switch, release in use, already told, app too old", () => {
    const s = { on: true, updateReady: true, held: "r-1", toldRelease: null };
    const v = { version: "0.5.0", build: 8 } as never;
    expect(updateReadyFor(s, manifest("r-2"), v)).toBe(true);
    expect(updateReadyFor(s, manifest("r-1"), v)).toBe(false);                       // the one in use
    expect(updateReadyFor({ ...s, toldRelease: "r-2" }, manifest("r-2"), v)).toBe(false);
    expect(updateReadyFor({ ...s, held: null }, manifest("r-2"), v)).toBe(false);    // never opened: nothing to compare
    expect(updateReadyFor({ ...s, updateReady: false }, manifest("r-2"), v)).toBe(false);
    expect(updateReadyFor({ ...s, on: false }, manifest("r-2"), v)).toBe(false);
    expect(updateReadyFor(s, manifest("r-2", "9.0.0"), v)).toBe(false);             // this app cannot apply it
  });
});

describe("a new app version, once per version (T234 v1.1)", () => {
  it("told once for a newer version on our server, not again; again for the next; never when off", async () => {
    let file: unknown = { version: "0.6.0", build: 9, notes: ["Alerts"] };
    const h = harness({ on: true, appVersion: true }, { latestApp: async () => file });
    await runBackgroundCheck(h.deps);
    await runBackgroundCheck(h.deps);
    file = { version: "0.6.1", build: 10 };
    await runBackgroundCheck(h.deps);
    expect(h.told.map((n) => [n.channel, n.title, n.body, n.data])).toEqual([
      ["app", "A new version of the app is out", "Version 0.6.0 is ready. Tap to see what's new and update.", { kind: "app", version: "0.6.0" }],
      ["app", "A new version of the app is out", "Version 0.6.1 is ready. Tap to see what's new and update.", { kind: "app", version: "0.6.1" }],
    ]);
    expect(h.settings.read().runs.map((r) => r.result)).toEqual(["new app version", "nothing to tell", "new app version"]);
    const off = vi.fn(async () => file);
    const o = harness({ on: true, appVersion: false, updateReady: true, held: "r-1" }, { latestApp: off });
    await runBackgroundCheck(o.deps);
    expect(off).not.toHaveBeenCalled();
  });

  it("a version file naming no version is reported and logged", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    try {
      const h = harness({ on: true, appVersion: true }, { latestApp: async () => ({ build: 3 }) });
      await runBackgroundCheck(h.deps);
      expect(sink).toHaveBeenCalledTimes(1);
      expect(h.told).toEqual([]);
    } finally { undo(); }
  });
});

describe("the settings file (T234, T527)", () => {
  it("a v1 file reads into v3 whole: every above/below alert kept as a crossing, its state and switches too", () => {
    const v1 = JSON.stringify({ v: 1, on: true, updateReady: true, held: "r-3", toldRelease: "r-2", runs: [],
      rules: [{ id: "a", station: "08MH001", stationName: "Vedder", quantity: "discharge", direction: "above", value: 50,
                water: { item: "w1", name: "Chilliwack River" }, createdAt: 1 },
              { id: "b", station: "08MF005", stationName: "Hope", quantity: "level", direction: "below", value: 2.5,
                water: null, createdAt: 2 }],
      ruleState: { a: { past: true, at: "t", value: 60, firedAt: 9 } } });
    const st = createNotifySettings({ read: () => v1, write: () => {} }).read();
    expect(st).toMatchObject({ v: 3, on: true, updateReady: true, appVersion: false, held: "r-3", toldRelease: "r-2",
                               refused: [], toldAppVersion: null, ruleState: { a: { past: true, at: "t", value: 60, firedAt: 9 } } });
    expect(st.rules.map((r) => [r.id, r.direction, r.threshold, r.on]))
      .toEqual([["a", "above", { kind: "value", value: 50 }, true], ["b", "below", { kind: "value", value: 2.5 }, true]]);
  });

  it("a v2 file: above/below kept (switch and state), a ±% alert refused with its words, reported, its state gone", () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    try {
      let text: string | null = JSON.stringify({ v: 2, on: true, updateReady: false, appVersion: false, held: null,
        toldRelease: null, toldAppVersion: null, runs: [], waterFired: { w1: 5 },
        rules: [{ id: "a", station: "08MH001", stationName: "Vedder", quantity: "discharge", kind: "below", value: 12, gapH: 6,
                  on: false, water: { item: "w1", name: "Chilliwack River" }, createdAt: 1 },
                { id: "p", station: "08MH001", stationName: "Vedder", quantity: "discharge", kind: "rise", value: 50, gapH: null,
                  on: true, water: { item: "w1", name: "Chilliwack River" }, createdAt: 2 }],
        ruleState: { a: { past: false, at: "t", value: 14, firedAt: 3 }, p: { past: true, change: 60 } } });
      const st = createNotifySettings({ read: () => text, write: (t) => { text = t; } });
      const s = st.read();
      expect(s.rules.map((r) => [r.id, r.direction, r.threshold, r.on])).toEqual([["a", "below", { kind: "value", value: 12 }, false]]);
      expect(s.refused).toEqual([{ line: "Vedder · Flow rises 50 % or more within 24 hours", why: "alerts for a change within a day are no longer available" }]);
      expect(s.ruleState).toEqual({ a: { past: false, at: "t", value: 14, firedAt: 3 } });
      expect("waterFired" in s).toBe(false);
      expect(sink).toHaveBeenCalled();
      // the first write keeps the note (v3 on disk), until the reader dismisses it
      st.update(setNotifyOn(true));
      expect(JSON.parse(text!)).toMatchObject({ v: 3, refused: [{ line: "Vedder · Flow rises 50 % or more within 24 hours" }] });
      expect(st.read().refused).toHaveLength(1);
      st.update(dismissRefused);
      expect(st.read().refused).toEqual([]);
      expect(st.read().rules.map((r) => r.id)).toEqual(["a"]);
    } finally { undo(); }
  });

  it("an alert that cannot be read is refused and said — not dropped quietly (reported once a session, above)", () => {
    const text = JSON.stringify({ v: 2, rules: [{ id: "x", station: "s", value: 1 }], ruleState: {} });
    const s = createNotifySettings({ read: () => text, write: () => {} }).read();
    expect([s.rules, s.refused]).toEqual([[], [{ line: "A saved alert", why: "the app could not read this alert" }]]);
  });

  it("one alert's switch never moves the master switch; on again it starts again, when it last fired kept", () => {
    const st = createNotifySettings(memory({ ...NOTIFY_DEFAULT, on: false, rules: [rule], ruleState: { r1: { past: true, firedAt: 7 } } }));
    st.update(setRuleOn("r1", false));
    expect([st.read().on, st.read().rules[0]!.on]).toEqual([false, false]);
    st.update(setRuleOn("r1", true));
    expect(st.read().ruleState).toEqual({ r1: { past: null, firedAt: 7 } });
  });

  it("opt-in by default; adding an alert turns notifications on and starts its state", () => {
    const st = createNotifySettings(memory());
    expect(st.read()).toEqual(NOTIFY_DEFAULT);
    expect(notifyActive(st.read())).toBe(false);
    st.update((s) => ({ ...s, ruleState: { r1: { past: true } } }));
    st.update(putRule(rule));
    expect(st.read().on).toBe(true);
    expect(st.read().ruleState).toEqual({});
    expect(notifyActive(st.read())).toBe(true);
    st.update(putRule({ ...rule, id: "r2" }));
    expect(st.read().rules.map((r) => r.id)).toEqual(["r1", "r2"]);
    st.update(removeRule("r1"));
    st.update(setUpdateReady(true));
    st.update(noteHeld("r-9"));
    expect(st.read()).toMatchObject({ rules: [{ id: "r2" }], updateReady: true, held: "r-9" });
    st.update(setNotifyOn(false));
    expect(notifyActive(st.read())).toBe(false);
  });

  it("an unreadable file reads as the defaults, with a note that says so (T554 item 2: settings.test.ts)", () => {
    expect(createNotifySettings({ read: () => "{nope", write: () => {} }).read())
      .toEqual({ ...NOTIFY_DEFAULT, refused: [{ line: "Your saved alerts", why: "the app could not read the alerts. The app kept a copy on this phone" }] });
  });
});

// (T554 item 1) an alert on a gauge that stopped reporting said nothing: the skip was computed and dropped.
describe("our own gauge data stands still (T2138)", () => {
  const three = ["08MH001", "08HA002", "08JB002"].map((station, i): GaugeAlertRule => ({ ...rule, id: `r${i + 1}`, station, stationName: `Gauge ${i + 1}` }));
  const HOUR = 3_600_000;
  /** the feed's rows, each gauge's one reading `minutes` after T0 */
  const file = (at: Record<string, number>): ObsFile => ({ fetchedAt: "", stations: Object.fromEntries(Object.entries(at).map(([s, m]) => [s, [[stamp(m), 1, 20]]])) });
  const standing = (told?: (n: Notice) => Promise<void>) => {
    const at = { now: file({ "08MH001": 0, "08HA002": 30, "08JB002": 60 }) };
    const h = harness({ on: true, rules: three }, { obs: async () => at.now, ...(told ? { notify: told } : {}) });
    return { ...h, at, run: async (hours: number) => { for (let i = 0; i < hours; i++) { await runBackgroundCheck(h.deps); h.tick(HOUR); } } };
  };

  // MUTATION: leave `feedStoodSince` out of the check -> three notices, each that its gauge has not reported
  it("one notice for all the alerts, a day after the newest reading of all, and no gauge is blamed", async () => {
    const h = standing();
    await h.run(25);                                                     // up to 24 h after T0: 23 after the newest reading
    expect(h.told).toEqual([]);
    await h.run(30);
    const since = localStamp(T0 + HOUR);
    expect(h.told.map((n) => [n.title, n.body])).toEqual([["No new gauge data", `The app has had no new gauge data since ${since}, so your alerts cannot be checked.`]]);
    for (const r of three) expect(alertListLine(r, h.settings.read().ruleState[r.id])).toContain(`no new gauge data since ${since}`);
  });

  // MUTATION: keep `silentTold` when the data comes back -> the gauge that stays silent is never told
  it("the data comes back: a gauge that stays silent is told in its own words", async () => {
    const h = standing();
    await h.run(30);
    h.at.now = file({ "08MH001": 30 * 60, "08HA002": 30 * 60, "08JB002": 60 });
    await runBackgroundCheck(h.deps);
    expect(h.told.map((n) => n.title)).toEqual(["No new gauge data", "Chilliwack River: flow alert"]);
    expect(h.told[1]!.body).toContain("Gauge 3 has not reported since");
    expect(h.settings.read().ruleState.r1!.still).toBeUndefined();
  });

  it("a gauge told as silent before keeps its own words, and does not hide the one notice", async () => {
    const h = standing();
    for (let i = 0; i <= 26; i++) { h.at.now = file({ "08MH001": 0, "08HA002": i * 60, "08JB002": i * 60 }); await h.run(1); }
    expect(h.told.map((n) => n.body.slice(0, 24))).toEqual(["Gauge 1 has not reported"]);
    await h.run(30);
    expect(h.told.map((n) => n.title)).toEqual(["Chilliwack River: flow alert", "No new gauge data"]);
    expect(alertListLine(three[0]!, h.settings.read().ruleState.r1)).toContain("gauge not reporting since");
  });

  // MUTATION: count from the file alone -> three notices: a new file with no rows says of every gauge that it has not reported
  it("a new file that holds no reading (the government's service stands): one notice too", async () => {
    const h = standing();
    await h.run(7);
    h.at.now = file({});
    await h.run(40);
    expect(h.told.map((n) => n.body)).toEqual([`The app has had no new gauge data since ${localStamp(T0 + HOUR)}, so your alerts cannot be checked.`]);
  });

  // MUTATION: mark only the alert that spoke -> the next one speaks once it is gone
  it("the alert that spoke is deleted, another switched off: not told again", async () => {
    const h = standing();
    await h.run(27);
    expect(h.told).toHaveLength(1);
    h.settings.update(removeRule("r1"));
    await h.run(2);
    h.settings.update(setRuleOn("r2", false));
    await h.run(10);
    expect(h.told).toHaveLength(1);
  });

  it("a notice that could not be raised is raised on the next run", async () => {
    let fail = true;
    const said: string[] = [];
    const h = standing(async (n) => { if (fail) { fail = false; throw offline(); } said.push(n.title); });
    await h.run(40);
    expect(said).toEqual(["No new gauge data"]);
  });
});

describe("an alert whose gauge is silent (T554 item 1)", () => {
  it("keeps why and since when, says so on its row and in the run line, tells once after a day, and clears", async () => {
    let rows: ObsFile = obs(40);
    const h = harness({ on: true, rules: [rule] }, { obs: async () => rows });
    await runBackgroundCheck(h.deps);                                    // a reading: evaluated
    const others = () => ({ ...obs(40), stations: { "08HA002": [[stamp((h.deps.now() - T0) / 60_000), 1, 1]] } }) as ObsFile;
    rows = others();                                                     // the gauge goes quiet, another reports
    h.tick(60 * 60_000);
    const quiet = await runBackgroundCheck(h.deps);
    const since = T0 + 60 * 60_000;
    expect(h.settings.read().ruleState.r1).toMatchObject({ skipped: "missing", skippedSince: since });
    expect(quiet.line).toBe("1 alert's gauge not reporting");
    expect(alertListLine(rule, h.settings.read().ruleState.r1))
      .toBe(`${rule.stationName} · ${alertLine(rule)} · not fired yet · gauge not reporting since ${localStamp(T0)}`);
    h.tick(ALERT_SILENT_TELL_MS - 1); rows = others();
    await runBackgroundCheck(h.deps);
    expect(h.told).toEqual([]);                                          // a day not yet up
    h.tick(1);
    await runBackgroundCheck(h.deps);
    h.tick(15 * 60_000);
    await runBackgroundCheck(h.deps);
    expect(h.told.map((n) => n.body)).toEqual([                          // once
      `${rule.stationName} has not reported since ${localStamp(T0)}, so this alert cannot be checked. It is checked again as soon as the gauge reports.`]);
    rows = obs(41, (h.deps.now() - T0) / 60_000);                        // it reports again
    await runBackgroundCheck(h.deps);
    const st = h.settings.read().ruleState.r1!;
    expect([st.skipped, st.skippedSince, st.silentTold]).toEqual([null, null, null]);
    expect(alertListLine(rule, st)).not.toContain("not reporting");
  });

  it("(T1990) a gauge that sends its level and no flow: the flow alert's row says so, from the same rows file", async () => {
    const h = harness({ on: true, rules: [rule] }, { obs: async () => ({ ...obs(40), stations: { [rule.station]: [[stamp(0), 1.2, null]] } }) });
    await runBackgroundCheck(h.deps);
    expect(alertListLine(rule, h.settings.read().ruleState.r1)).toBe(`${rule.stationName} · ${alertLine(rule)} · not fired yet · This gauge sends no flow now, only its water level.`);
  });
});

describe("(T1694) an alert rings once per crossing, for a crossing that happened while it was set", () => {
  const minutes = (h: { deps: CheckDeps }) => (h.deps.now() - T0) / 60_000;

  it("the reading shown at Save sets the side: a rise before the first check rings; one too old, or none, waits as before", async () => {
    for (const [seen, rings] of [[{ at: stamp(0), value: 30 }, 1], [{ at: stamp(0), value: 60 }, 0],
                                 [{ at: stamp(-7 * 60), value: 30 }, 0], [null, 0]] as const) {
      const h = harness({}, { obs: async () => obs(80, minutes(h)) });
      h.settings.update(putRule(rule, seen));
      h.tick(9 * 3_600_000);
      await runBackgroundCheck(h.deps);
      expect([seen, h.told.length]).toEqual([seen, rings]);
    }
  });

  it("the main switch on again starts every alert again: a rise while it was off is not told, the next one is", async () => {
    let v = 30;
    const h = harness({ on: true, rules: [rule] }, { obs: async () => obs(v, minutes(h)) });
    await runBackgroundCheck(h.deps);
    h.settings.update(setNotifyOn(false));
    v = 80; h.tick(21 * 24 * 3_600_000);
    h.settings.update((s) => setNotifyOn(true)(setUpdateReady(false)(s)));
    await runBackgroundCheck(h.deps);
    expect(h.settings.read().rules[0]!.on).toBe(false);                  // (T1761) off with the rest: turned on by itself
    h.settings.update(setRuleOn(rule.id, true));
    await runBackgroundCheck(h.deps);
    expect(h.told).toEqual([]);                                          // MUTATION PIN: "flow went up"
    for (const next of [30, 80]) { v = next; h.tick(3_600_000); await runBackgroundCheck(h.deps); }
    expect(h.told).toHaveLength(1);
  });

  it("two checks at once are one after the other: one rise rings once, one release is told once", async () => {
    let v = 30;
    const h = harness({ on: true, rules: [rule], updateReady: true, held: "r-1" },
                      { obs: async () => { await new Promise((r) => setTimeout(r, 1)); return obs(v, minutes(h)); }, manifest: async () => manifest("r-1") });
    await runBackgroundCheck(h.deps);
    v = 80; h.tick(3_600_000);
    // a phone takes a moment to raise one: without it the first check was done before the second read what it had told
    const notify: typeof h.deps.notify = async (n) => { await new Promise((r) => setTimeout(r, 2)); return h.deps.notify(n); };
    const both = { ...h.deps, notify, manifest: async () => manifest("r-2") };
    await Promise.all([runBackgroundCheck(both), runBackgroundCheck({ ...both, woke: { downloading: null } })]);
    expect(h.told.map((n) => n.title)).toEqual(["Chilliwack River: flow went up", "New regulations data is ready"]);
  });

  it("the main switch, or the alert's own, turned off while the gauges are read: nothing rings, the alert's side stands", async () => {
    for (const off of [setNotifyOn(false), setRuleOn("r1", false)]) {
      const was = { past: false, at: stamp(-60), value: 30 };
      const h = harness({ on: true, rules: [rule], ruleState: { r1: was } }, { obs: async () => { h.settings.update(off); return obs(80); } });
      await runBackgroundCheck(h.deps);
      expect(h.told).toEqual([]);
    }
  });

  it("(T1996) a crossing while the phone blocks notifications starts no quiet hours, and leaves those of the last ring", async () => {
    const h = harness({ on: true, rules: [rule], ruleState: { r1: { past: false, at: stamp(-60), value: 30, firedAt: T0 - 13 * 3_600_000, rang: 51 } } },
                      { obs: async () => obs(80) });
    await runBackgroundCheck({ ...h.deps, allowed: async () => false });
    expect(h.told).toEqual([]);
    expect(h.settings.read().ruleState.r1).toMatchObject({ past: true, value: 80, firedAt: T0 - 13 * 3_600_000, rang: 51 });
  });

  it("blocked in the phone's settings: nothing is raised, the release is not marked as told, the run says why; allowed again, it is told", async () => {
    let allowed = false;
    const h = harness({ on: true, rules: [rule], ruleState: { r1: { past: false, at: stamp(-60), value: 30 } }, updateReady: true, held: "r-1" },
                      { obs: async () => obs(80), manifest: async () => manifest("r-2") });
    const deps = { ...h.deps, allowed: async () => allowed };
    const r = await runBackgroundCheck(deps);
    expect([h.told, r.line, h.settings.read().toldRelease]).toEqual([[], NOTIFY_WORDS.permission.denied, null]);
    expect(h.settings.read().ruleState.r1).toMatchObject({ past: true, firedAt: null, rang: null });   // a blocked crossing is dropped
    allowed = true;
    await runBackgroundCheck(deps);
    expect(h.told.map((n) => n.title)).toEqual(["New regulations data is ready"]);
  });
});

describe("(T2041) one kind turned off in the phone's settings (Android)", () => {
  const start = { on: true, rules: [rule], ruleState: { r1: { past: false, at: stamp(-60), value: 30 } }, updateReady: true, held: "r-1" };
  const run = async (off: readonly NotifyKind[] | Error) => {
    const h = harness(start, { obs: async () => obs(80), manifest: async () => manifest("r-2") });
    const r = await runBackgroundCheck({ ...h.deps, allowed: async () => true, kindsOff: async () => { if (off instanceof Error) throw off; return off; } });
    return { told: h.told.map((n) => n.channel), line: r.line, fired: h.settings.read().ruleState.r1!.firedAt, release: h.settings.read().toldRelease };
  };
  it("gauge alerts off: none is raised or counts as fired, the new data is still told, and the run says why", async () => {
    expect(await run(["gauges"])).toEqual({ told: ["updates"], fired: null, release: "r-2",
      line: "Gauge alerts are turned off in the phone's settings, so none can be shown, new data ready" });
  });
  it("new data off: it is not marked as told, and the gauge alert rings", async () => {
    expect(await run(["updates"])).toEqual({ told: ["gauges"], fired: expect.any(Number), release: null,
      line: "Notifications about new regulations data are turned off in the phone's settings, so none can be shown, 1 alert" });
  });
  it("a kind that is off here too is not spoken of; switches that cannot be read hold nothing back", async () => {
    expect(await run(["stocking", "app"])).toMatchObject({ told: ["gauges", "updates"], line: "1 alert, new data ready" });
    expect(await run(new Error("no channels"))).toMatchObject({ told: ["gauges", "updates"] });
  });
});

describe("(T1694) a level on another zero than the gauge's record", () => {
  it("is compared with no past year: a level-for-the-day alert says nothing; a plain value still rings", async () => {
    const level = (id: string, threshold: GaugeAlertRule["threshold"]): GaugeAlertRule => ({ ...rule, id, quantity: "level", threshold });
    const rules = [level("p", { kind: "percentile", pct: 90, byDay: Array.from({ length: 366 }, () => 2) }), level("v", { kind: "value", value: 2 })];
    const ring = async (offRecord?: string[]) => {
      let m = 1, at = -30;
      const h = harness({ on: true, rules }, { obs: async () => ({ fetchedAt: "", stations: { [rule.station]: [[stamp(at), m, null]] }, ...(offRecord ? { offRecord } : {}) }) });
      await runBackgroundCheck(h.deps);
      m = 3; at = -5;
      await runBackgroundCheck(h.deps);
      said = rules.map((r) => alertCannotRing(r, h.settings.read().ruleState[r.id]));
      return h.told.map((n) => (n.data as { rule: string }).rule);
    };
    let said: (string | null)[] = [];
    // (T1760) the stopped alert's row says why; the plain value's says nothing
    await ring([rule.station]);
    expect(said).toEqual([NOTIFY_WORDS.alerts.cannotRing, null]);
    await ring();
    expect(said).toEqual([null, null]);
    expect([await ring(), await ring([rule.station]), await ring(["08XX999"])]).toEqual([["p", "v"], ["v"], ["p", "v"]]);
  });
});

describe("(T1694) a silence is counted from the gauge's newest reading", () => {
  const H = 3_600_000;
  /** (T2138) the alert's gauge, and another that reports: the feed itself does not stand still */
  const beside = (at: number, now: number): ObsFile => { const f = obs(40, at); return { ...f, stations: { ...f.stations, "08HA002": [[stamp((now - T0) / 60_000), 1, 1]] } }; };
  it("two late readings a day apart are not one long silence; one late reading is told after 24 h, naming its own time", async () => {
    let at = -7 * 60;
    const h = harness({ on: true, rules: [rule] }, { obs: async () => beside(at, h.deps.now()) });
    await runBackgroundCheck(h.deps);
    at = 18 * 60; h.tick(25 * H);
    await runBackgroundCheck(h.deps);
    expect(h.told).toEqual([]);                                          // MUTATION PIN: "has not reported since" the day before
    h.tick(17 * H);
    await runBackgroundCheck(h.deps);
    expect(h.told.map((n) => n.body)).toEqual([
      `${rule.stationName} has not reported since ${localStamp(T0 + 18 * H)}, so this alert cannot be checked. It is checked again as soon as the gauge reports.`]);
  });

  it("a gauge that always reports more than a day late is told once, not at each reading", async () => {
    let at = 0;
    const h = harness({ on: true, rules: [rule] }, { obs: async () => beside(at, h.deps.now()) });
    await runBackgroundCheck(h.deps);
    for (let d = 1; d <= 12; d++) { h.tick(12 * H); if (d % 3 === 0) at = (d * 12 - 30) * 60; await runBackgroundCheck(h.deps); }
    expect(h.told).toHaveLength(1);                                      // MUTATION PIN: one per late reading
    at = 144 * 60; await runBackgroundCheck(h.deps);                     // it reports in time, then stops: told again
    h.tick(25 * H); await runBackgroundCheck(h.deps);
    expect(h.told).toHaveLength(2);
  });

  it("weeks with no line for the day, then a short pause: nothing is told until 24 h after the last reading", async () => {
    const p: GaugeAlertRule = { ...rule, threshold: { kind: "percentile", pct: 50, byDay: Array.from({ length: 366 }, () => null) } };
    let at = 0;
    const h = harness({ on: true, rules: [p], ruleState: { r1: { past: false, at: stamp(-60), value: 30 } } }, { obs: async () => beside(at, h.deps.now()) });
    for (let d = 0; d < 40; d++) { at = d * 24 * 60; await runBackgroundCheck(h.deps); h.tick(24 * H); }
    at = 40 * 24 * 60 - 7 * 60;
    await runBackgroundCheck(h.deps);
    expect(h.told).toEqual([]);                                          // MUTATION PIN: "has not reported since" 40 days before
    h.tick(17 * H);
    await runBackgroundCheck(h.deps);
    expect(h.told.map((n) => n.body.split(",")[0])).toEqual([`${rule.stationName} has not reported since ${localStamp(T0 + at * 60_000)}`]);
  });
});

describe("(T1694) a phone with no free space still rings, once", () => {
  function full(state: Partial<NotifyState>) {
    let text = JSON.stringify({ ...NOTIFY_DEFAULT, ...state }), room = false;
    const settings = createNotifySettings({ read: () => text, write: (t) => { if (!room) throw new Error("ENOSPC"); text = t; } });
    return { settings, setRoom: (r: boolean) => { room = r; }, saved: () => JSON.parse(text) as NotifyState };
  }
  it("the kept copies are dropped to save what was told; when that is not enough, this runtime remembers it", async () => {
    const undo = setFailureSink(() => {});
    try {
      for (const helps of [true, false]) {
        const f = full({ on: true, rules: [rule], ruleState: { r1: { past: false, at: stamp(-60), value: 30 } } });
        const h = harness({}, {});
        const makeRoom = vi.fn(() => f.setRoom(helps));
        const deps = { ...h.deps, settings: f.settings, makeRoom, obs: async () => obs(80, (h.deps.now() - T0) / 60_000) };
        for (let i = 0; i < 3; i++) { await runBackgroundCheck(deps); h.tick(15 * 60_000); }
        expect([helps, h.told.length, f.saved().ruleState.r1!.past]).toEqual([helps, 1, helps]);
        expect(makeRoom).toHaveBeenCalled();
      }
    } finally { undo(); }
  });
});

describe("(T2089) high water that came between two checks", () => {
  /** the flow at each hour, a reading every 30 minutes, the last 6 hours held, as the gauge file has them */
  const file = (flow: (h: number) => number, hour: number): ObsFile => ({ fetchedAt: new Date(T0).toISOString(), stations: { "08MH001":
    Array.from({ length: 13 }, (_, i) => hour - 6 + i / 2).map((h) => [stamp(h * 60), 1.1, flow(h)] as const) } }) as ObsFile;
  const rang = async (flow: (h: number) => number, checks: readonly number[], o: Partial<GaugeAlertRule> = {}) => {
    const r = { ...rule, threshold: { kind: "value", value: 30 }, ...o } as GaugeAlertRule;
    const h = harness({ on: true, rules: [r], ruleState: { r1: { past: false, at: stamp(0) } } }, { obs: async () => file(flow, (h.deps.now() - T0) / 3_600_000) });
    const at: number[] = [];
    let last = 0;
    for (const c of checks) {
      h.tick((c - last) * 3_600_000);
      last = c;
      const n = h.told.length;
      await runBackgroundCheck(h.deps);
      if (h.told.length > n) at.push(c);
    }
    return { at, state: h.settings.read().ruleState.r1!, told: h.told };
  };
  const dip = (h: number) => (h < 1 ? 25 : h < 30 ? 35 : h < 35 ? 24 : 90);

  it("the water went down and crossed the line again: it rings, once", async () => {
    const r = await rang(dip, [1, 10, 20, 29, 38, 39]);
    expect(r.at).toEqual([1, 38]);
    expect(r.told[1]!.body).toContain("Now 90 m³/s");
  });
  it("an alert for water going below the line does the same", async () => {
    expect((await rang((h) => 60 - dip(h), [1, 20, 29, 38], { direction: "below" })).at).toEqual([1, 38]);
  });
  it("a dip inside the margin is no crossing", async () => {
    expect((await rang((h) => (h >= 30 && h < 35 ? 29.8 : 35), [1, 20, 29, 38])).at).toEqual([1]);
  });
  it("a peak that is over is not told, and a dip read by the check before is not counted twice", async () => {
    expect((await rang((h) => (h >= 2 && h < 7 ? 60 : 20), [0.5, 8.5])).at).toEqual([]);
    expect((await rang(dip, [1, 20, 32, 36, 38])).at).toEqual([1, 36]);
  });
  it("in the 12 quiet hours it stays quiet, unless the rise is big", async () => {
    const at = (top: number) => rang((h) => (h < 1 ? 25 : h < 4 ? 35 : h < 7 ? 24 : top), [1, 3, 9]);
    const small = await at(40);
    expect([small.at, small.state.untold]).toEqual([[1], true]);
    expect((await at(90)).at).toEqual([1, 9]);
  });
  it("a level that goes by the tide's average is judged on the average alone", async () => {
    const h = harness({ on: true, rules: [{ ...rule, quantity: "level", threshold: { kind: "value", value: 1 } }],
                        ruleState: { r1: { past: true, at: stamp(-300), value: 1.2, mean: true } } },
                      { obs: async () => ({ ...obs(40), stations: { "08MH001": [[stamp(-60), 0.2, 40], [stamp(0), 1.6, 40]] }, tidal: { "08MH001": 1.2 } }) });
    await runBackgroundCheck(h.deps);
    expect(h.told).toEqual([]);
  });
});
