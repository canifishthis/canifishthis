/** (T200) The background check's stocked lakes: what is told, kept and put back; the settings that hold them. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FeedNeedsNewerApp, parseStockingFeed, setFailureSink, STOCKING_FEED_FORMAT, type StockingFeed } from "@app/core";
import { runBackgroundCheck, type CheckDeps, type Notice } from "./check";
import { createNotifySettings, notifyActive, NOTIFY_DEFAULT, putStockAlert, removeStockAlert, setNotifyOn, setStockAlertOn } from "./settings";

const T0 = Date.parse("2026-06-13T08:00:00-07:00");
const LAKES = [{ item: "wbk:1", name: "Stake Lake", closed: [] }, { item: "wbk:2", name: "Roche Lake" }];
const feed = (...items: string[]): StockingFeed => parseStockingFeed({ format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-06-13T14:00:00Z",
  newest: "2026-06-12", lakes: Object.fromEntries(items.map((i) => [i, { rows: [["2026-06-12", "KO", "Fry", 2500, 0.4, "2026-06-13"]] }])) })!;

function harness(more: Partial<CheckDeps> = {}) {
  const file = { text: null as string | null, full: 0 };
  const settings = createNotifySettings({ read: () => file.text, write: (t) => { if (file.full-- > 0) throw new Error("no space"); file.text = t; } });
  for (const l of LAKES) settings.update(putStockAlert(l, null, T0 - 86_400_000));
  const told: Notice[] = [];
  const deps: CheckDeps = { settings, obs: async () => { throw new Error("no gauge alert is on"); }, manifest: async () => { throw new Error("no"); },
    stocking: async () => feed("wbk:1", "wbk:2"), notify: async (n) => { told.push(n); }, now: () => T0, ...more };
  const run = async () => (await runBackgroundCheck(deps)).line;
  return { settings, told, deps, run, file, last: () => settings.read().stocking.map((a) => a.last) };
}
let reported: unknown[] = [], undo = () => {};
beforeEach(() => { reported = []; undo = setFailureSink((e) => { reported.push(e); }); });
afterEach(() => undo());

describe("(T200) the background check's stocked lakes", () => {
  it("one lake: its notice opens it; the next check says nothing", async () => {
    const h = harness({ stocking: async () => feed("wbk:1") });
    expect([await h.run(), await h.run()]).toEqual(["1 alert", "nothing to tell"]);
    expect(h.told).toEqual([{ channel: "stocking", title: "Stake Lake was stocked", body: "Jun 12: 2,500 kokanee, very small.", data: { kind: "stocking", item: "wbk:1" } }]);
    expect(h.settings.read().stocking.map((a) => a.missing)).toEqual([false, true]);
  });

  it("two lakes at once: one notice, for no lake alone", async () => {
    const h = harness();
    await h.run();
    expect(h.told.map((n) => [n.title, n.data])).toEqual([["2 of your lakes were stocked", { kind: "stocking", item: null }]]);
  });

  it("no lake on: the list is not asked for; no file yet: nothing is said or reported", async () => {
    let asked = 0;
    const h = harness({ stocking: async () => { asked++; return null; } });
    expect([await h.run(), asked]).toEqual(["nothing to tell", 1]);
    for (const l of LAKES) h.settings.update(setStockAlertOn(l.item, false, T0));
    expect([await h.run(), asked, reported]).toEqual(["no alerts set", 1, []]);
  });

  it("a notice that could not be raised is raised by the next check", async () => {
    let fail = true;
    const told: Notice[] = [];
    const h = harness({ notify: async (n) => { if (fail) throw new Error("not raised"); told.push(n); } });
    expect(await h.run()).toBe("failed: not raised");
    expect(h.last()).toEqual([null, null]);
    fail = false;
    expect([await h.run(), told.length]).toEqual(["1 alert", 1]);
  });

  it("notifications blocked: nothing is asked or marked as told, so it comes once they are allowed", async () => {
    let ok = false;
    const h = harness({ allowed: async () => ok });
    await h.run();
    expect([h.told, h.last()]).toEqual([[], [null, null]]);
    ok = true;
    await h.run();
    expect(h.told).toHaveLength(1);
  });

  it("no free space: room is made; with none to make, nothing is told that would be told again every check", async () => {
    const room = harness({ makeRoom: () => {} });
    room.file.full = 1;
    await room.run();
    expect(room.told).toHaveLength(1);
    const none = harness({ makeRoom: () => {} });
    none.file.full = 2;
    expect([await none.run(), none.told]).toEqual(["failed: no space", []]);
  });

  it("a switch turned off, or a lake deleted, while the list is read: nothing is told of it, and it stays as the reader left it", async () => {
    const h = harness({ stocking: async () => { h.settings.update(setStockAlertOn("wbk:1", false, T0)); h.settings.update(removeStockAlert("wbk:2")); return feed("wbk:1", "wbk:2"); } });
    await h.run();
    expect([h.told, h.settings.read().stocking.map((a) => [a.item, a.on])]).toEqual([[], [["wbk:1", false]]]);
  });

  it("offline is silent; a list for a newer app waits, said in the run and not reported; a server's fault is reported", async () => {
    const lines: string[] = [];
    for (const e of [new TypeError("Network request failed"), new FeedNeedsNewerApp("stocking", "9.0.0"), new Error("HTTP 500")])
      lines.push(await harness({ stocking: async () => { throw e; } }).run());
    expect(lines).toEqual(["offline", "stocked lake alerts wait for the app update", "failed: HTTP 500"]);
    expect(reported.map(String)).toEqual(["Error: HTTP 500"]);
  });
});

describe("(T200) the kept lakes", () => {
  it("one turned on turns notifications on and keeps the check running; the top switch turns it off and it stays in the list", () => {
    const on = putStockAlert(LAKES[0]!, null, T0)(NOTIFY_DEFAULT), off = setNotifyOn(false)(on);
    expect([on.on, notifyActive(on), off.stocking.map((a) => [a.name, a.on]), notifyActive({ ...off, on: true })]).toEqual([true, true, [["Stake Lake", false]], false]);
  });
  it("the same lake twice is one alert, in its place, with what it told", async () => {
    const h = harness();
    await h.run();
    h.settings.update(putStockAlert({ item: "wbk:1", name: "Stake" }, null, T0));
    expect(h.settings.read().stocking.map((a) => a.name)).toEqual(["Stake", "Roche Lake"]);
    expect(h.last()).toEqual(["2026-06-12", "2026-06-12"]);
  });
  it("a file from before has none; one that cannot be read is left out and reported", () => {
    const read = (stocking?: unknown) => createNotifySettings({ read: () => JSON.stringify({ v: 3, on: true, stocking }), write: () => {} }).read().stocking;
    expect([read(), read([{ item: 4 }]), reported.map(String)]).toEqual([[], [], ["Error: notify.json: 1 stocked lake alert(s) unreadable"]]);
  });
});
