/** (T231) The data updates in words, and the sync icon's states over them — whole strings pinned. */
import { describe, expect, it } from "vitest";
import { spaceLine } from "./install";
import { syncVM } from "./more";
import { updateLogText, updateLogVM } from "./updateLog";
import { bellLabel, dataUpdatePopupVM, failedSources, failureWords, keptRulesLine, newDataWaiting, syncErrorVM, updatedToast, updateSourcesVM, UPDATE_WORDS,
         type UpdateSourceInput } from "./updates";

const NOW = Date.parse("2026-10-28T20:00:00Z");
const MIN = 60_000, H = 3_600_000;
const src = (k: UpdateSourceInput["k"], o: Partial<UpdateSourceInput> = {}): UpdateSourceInput =>
  ({ k, checkedAt: NOW - 3 * MIN, updatedAt: NOW - 2 * H, error: null, failedAt: null, offline: false, ...o });
const base = { feed: true, feedFetchedAt: new Date(NOW - 20 * MIN).toISOString(), checkedAt: (NOW - MIN) as number | null, checking: false,
               newRelease: null, now: NOW };
const idle: { downloading: number | null; ready: boolean; waitingWifi: boolean; failed: string[]; done: boolean; newer?: "waits" | "refused" | null } =
  { downloading: null, ready: false, waitingWifi: false, failed: [], done: false };

describe("syncVM: the update service's states", () => {
  it("checking > error > downloading > done > ready / waiting > the feed rules", () => {
    const at = (u: Partial<typeof idle>, s: Partial<typeof base> = {}) => syncVM({ ...base, ...s, update: { ...idle, ...u } });
    expect(at({ failed: ["the data release"] }, { checking: true }).kind).toBe("checking");
    expect(at({ failed: ["the live gauge readings", "the DFO salmon feed"], downloading: 0.5 })).toEqual({
      kind: "error", label: "Refresh data: could not update the live gauge readings and the DFO salmon feed",
      hint: "Shows what could not be updated, and lets you try again" });
    expect(at({ downloading: 0.42, done: true })).toMatchObject({ kind: "downloading", progress: 0.42,
                                                                 label: "Refresh data: downloading an update, 42%" });
    expect(at({ done: true, ready: true }).label).toBe("Refresh data: up to date, just checked");
    expect(at({ ready: true })).toMatchObject({ kind: "stale",
      label: "Refresh data: new data is downloaded. The app uses the new data the next time you leave the app and come back" });
    expect(at({ waitingWifi: true }).label).toBe("Refresh data: an update is waiting for Wi-Fi");
    expect(at({}).kind).toBe("fresh");
    expect(at({}, { checkedAt: null }).kind).toBe("stale");
  });
  it("(T2044) newer data that is not in use: never \"up to date\", also after a clean check or a failure nobody is shown", () => {
    const at = (u: Partial<typeof idle>) => { const v = syncVM({ ...base, update: { ...idle, ...u } }); return `${v.kind}: ${v.label}`; };
    expect([at({ newer: "waits" }), at({ newer: "waits", done: true }), at({ newer: "refused" }), at({ newer: null })]).toEqual([
      "stale: Refresh data: newer data is available", "done: Refresh data: newer data is available",
      "fresh: Refresh data: newer data is available", "fresh: Refresh data: up to date"]);
  });
});

describe("the sources' words", () => {
  it("failures in the reader's words; offline shows red only after a manual check", () => {
    expect(failureWords("x: HTTP 503", false)).toBe("The server did not answer");
    expect(failureWords("core: sha256 0123…, the manifest says ab…", false)).toBe("A downloaded file did not pass its check");
    expect(failureWords("x: Network request failed", true)).toBe("No connection");
    expect(failureWords("x: not a feed", false)).toBe("The download could not be read");
    const s = [src("gauges", { error: "offline", offline: true }), src("dfo", { error: "x: HTTP 500" }), src("inseason")];
    expect(failedSources(s, false).map((x) => x.k)).toEqual(["dfo"]);
    expect(failedSources(s, true).map((x) => x.k)).toEqual(["gauges", "dfo"]);
  });

  it("the More tab's Updates line and one line per source", () => {
    const vm = updateSourcesVM({ sources: [src("gauges"), src("release", { checkedAt: null, updatedAt: null })],
                                 release: { phase: "current", progress: null }, now: NOW });
    expect(vm.line).toBe("Checked 3 min ago");
    expect(vm.sources.map((s) => `${s.name}: ${s.line}`)).toEqual([
      "Live gauge readings: Checked 3 min ago · updated 2h ago",
      "Regulations, map and salmon data: Not checked yet · not updated on this device yet"]);
    expect(updateSourcesVM({ sources: [src("gauges")], release: { phase: "downloading", progress: { bytes: 1, of: 4 } },
                             now: NOW }).line).toBe("Downloading an update, 25%");
    expect(updateSourcesVM({ sources: [src("gauges", { error: "HTTP 500" })], release: null, now: NOW }).line)
      .toBe("1 source could not be updated");
    // (T555) a refused release is a named state of the row, not "checked just now"
    expect(updateSourcesVM({ sources: [src("gauges")], release: { phase: "current", progress: null, refused: "r-2" }, now: NOW }).line)
      .toBe("The new data could not be used on this device. The app keeps using the old data.");
  });

  it("(T703) what More keeps of the lines: a release the app cannot use, a download, a failed source — a healthy check, nothing", () => {
    const vm = (release: Parameters<typeof updateSourcesVM>[0]["release"], sources = [src("gauges")]) =>
      updateSourcesVM({ sources, release, now: NOW });
    const kept = (v: ReturnType<typeof vm>) => [v.notice, v.release, v.sources.filter((s) => s.problem).length];
    expect(kept(vm({ phase: "current", progress: null }))).toEqual([null, null, 0]);
    expect(kept(vm(null))).toEqual([null, null, 0]);
    expect(kept(vm({ phase: "app-too-old", progress: null }))).toEqual(["Update the app to get new regulations", null, 0]);
    expect(kept(vm({ phase: "current", progress: null, refused: "r-2" })))
      .toEqual(["The new data could not be used on this device. The app keeps using the old data.", null, 0]);
    expect(kept(vm({ phase: "waiting-wifi", progress: null }))).toEqual([null, "An update is waiting for Wi-Fi", 0]);
    expect(kept(vm({ phase: "ready", progress: null }))).toEqual([null, "New data is downloaded. The app uses the new data the next time you leave the app and come back", 0]);
    expect(kept(vm(null, [src("gauges", { error: "HTTP 500" })]))).toEqual([null, null, 1]);
  });

  it("the failure sheet: what failed, when it last succeeded, Retry", () => {
    const vm = syncErrorVM([src("dfo", { error: "HTTP 500" }), src("release", { error: "sha256 x", checkedAt: null })], NOW);
    expect(vm.title).toBe("Could not update");
    expect(vm.rows).toEqual([
      { k: "dfo", name: "DFO salmon", problem: "The server did not answer", last: "Last succeeded 3 min ago",
        label: "DFO salmon. The server did not answer. Last succeeded 3 min ago." },
      { k: "release", name: "Regulations, map and salmon data", problem: "A downloaded file did not pass its check",
        last: "This device has not reached this source yet",
        label: "Regulations, map and salmon data. A downloaded file did not pass its check. This device has not reached this source yet." }]);
    expect(vm.retry).toBe("Retry");
  });

  it("(T1763) an update the phone has no room for says so, and what it needs, on More and in the bell", () => {
    const full = spaceLine(173_600_000, 90_000_000);
    const words = "Not enough free space: the download needs about 173.6 MB and this phone has 90.0 MB free. Free up some space and try again.";
    const s = [src("release", { error: full })];
    expect(updateSourcesVM({ sources: s, release: { phase: "current", progress: null }, now: NOW }).sources[0]!.shown)
      .toBe(`Regulations, map and salmon data: Checked 3 min ago · updated 2h ago · ${words}`);
    const row = syncErrorVM(s, NOW).rows[0]!;
    expect([row.problem, row.label]).toEqual([words, `Regulations, map and salmon data. ${words} Last succeeded 3 min ago.`]);
  });

  it("(T2044) newer data waits: the last success is the last real update, not the check that answered", () => {
    const last = (o: Partial<UpdateSourceInput>) => syncErrorVM([src("release", { error: "x", ...o })], NOW).rows[0]!.last;
    expect([last({ newer: true }), last({ newer: true, updatedAt: null }), last({})]).toEqual(
      ["Last succeeded 2h ago", "Not updated on this device yet", "Last succeeded 3 min ago"]);
  });

  it("the toast and the bell", () => {
    expect(updatedToast("2026-10-27")).toBe("Updated to Oct 27, 2026");
    expect(updatedToast(null)).toBe("Data updated");
    expect(bellLabel("2 in-season changes not on the map yet", 1))
      .toBe("2 in-season changes not on the map yet; 1 update failed");
    expect(bellLabel(null, 2)).toBe("2 updates failed");
  });

  it("(T676 item 2) a live feed this app is too old for: its row and the More tab say why it is not updating", () => {
    const vm = updateSourcesVM({ sources: [src("gauges"), src("dfo", { needsApp: "0.9.0" })], release: { phase: "current", progress: null }, now: NOW });
    expect(vm.sources.map((s) => s.problem)).toEqual([null, UPDATE_WORDS.row.feedTooOld]);
    expect([vm.line, vm.notice]).toEqual([UPDATE_WORDS.row.feedTooOld, UPDATE_WORDS.row.feedTooOld]);
    expect(UPDATE_WORDS.row.feedTooOld).toBe("New data needs the latest app. The app shows the last copy of the data.");
    // not a failure: the badge's count is untouched; a release too old for the app is said first
    expect(failedSources(vm.sources.map((s) => src(s.k, { needsApp: "0.9.0" })), true)).toEqual([]);
    expect(updateSourcesVM({ sources: [src("dfo", { needsApp: "0.9.0" })], release: { phase: "app-too-old", progress: null }, now: NOW }).notice)
      .toBe(UPDATE_WORDS.row.appTooOld);
  });

  it("(T1698) the bell's sentence is More's too: a release, a feed, and a feed with no row here (run timing)", () => {
    const appLine = "New data needs a newer app. It is not available for your phone yet.";
    const at = (o: Partial<Parameters<typeof updateSourcesVM>[0]>) => {
      const vm = updateSourcesVM({ sources: [src("gauges")], release: null, now: NOW, appLine, ...o });
      return [vm.line, vm.notice, vm.sources.at(-1)!.problem];
    };
    expect([at({ release: { phase: "app-too-old", progress: null } }), at({ sources: [src("dfo", { needsApp: "0.9.0" })] }), at({ needsApp: "0.9.0" })])
      .toEqual([[appLine, appLine, null], [appLine, appLine, appLine], [appLine, appLine, null]]);
  });
});

describe("(T253) the background prefetch in words", () => {
  it("the Updates log names the prefetch's steps", () => {
    const at = Date.parse("2026-10-28T20:00:01Z");
    const rows = updateLogVM([
      { at, source: "prefetch", kind: "prefetched", bytes: 2_209_024, ms: 1840, note: "water" },
      { at, source: "prefetch", kind: "paused", note: "background" },
      { at, source: "prefetch", kind: "resumed", note: "after background" },
    ]);
    expect(rows.map((r) => [r.source, r.result, r.detail])).toEqual([
      ["Prefetch", "resumed", "after background"], ["Prefetch", "paused", "background"],
      ["Prefetch", "prefetched", "2.2 MB · 1840 ms · water"]]);
    expect(updateLogText([{ at, source: "prefetch", kind: "paused", note: "slow" }],
                         { version: "v", platform: "web", env: "local", origin: "o", channel: "live", release: null }, at))
      .toContain("prefetch | paused | slow");
  });
});

describe("the downloaded-data popup (T1330)", () => {
  it("says the whole sentence and its two buttons while a release is ready, once per release", () => {
    expect(dataUpdatePopupVM({ phase: "ready", target: "r-b" }, null))
      .toEqual({ text: "New data has been downloaded.", apply: "Apply now", later: "Later" });
    // Later put off THIS release: nothing until a newer one is staged
    expect(dataUpdatePopupVM({ phase: "ready", target: "r-b" }, "r-b")).toBeNull();
    expect(dataUpdatePopupVM({ phase: "ready", target: "r-c" }, "r-b"))
      .toEqual({ text: "New data has been downloaded.", apply: "Apply now", later: "Later" });
  });

  it("nothing while the release is not ready (downloading, waiting, in use) or there is none", () => {
    for (const phase of ["current", "waiting-wifi", "downloading", "app-too-old"] as const)
      expect(dataUpdatePopupVM({ phase, target: "r-b" }, null)).toBeNull();
    expect(dataUpdatePopupVM({ phase: "ready", target: null }, null)).toBeNull();
    expect(dataUpdatePopupVM(null, null)).toBeNull();
  });

  it("(T2096) newer data waits once it is downloaded, or held for Wi-Fi; no other time", () => {
    expect((["current", "waiting-wifi", "downloading", "ready", "app-too-old"] as const).filter((phase) => newDataWaiting({ phase }))).toEqual(["waiting-wifi", "ready"]);
    expect(newDataWaiting(null)).toBe(false);
  });

  it("the stuck restart's line, whole", () => {
    expect(UPDATE_WORDS.restartStuck).toBe("The app could not restart by itself. Close and reopen it to use the new data.");
    expect(UPDATE_WORDS.restartStuckChoice).toBe("The app could not restart by itself. Close and reopen it to use your new choice.");
  });
});

describe("(T1980) the website opened the rules it kept", () => {
  const noon = (d: number) => Date.UTC(2026, 11, d, 20), at = noon(20);
  const line = (r: Parameters<typeof keptRulesLine>[1], nowMs = noon(25)) => keptRulesLine(at, r, nowMs);
  it("says the day and how old they are, counted in B.C. days", () => {
    expect([line(null, noon(20) + 60_000), line(null, noon(21)), line({ phase: "downloading", newest: false })]).toEqual([
      { line: "Rules saved today. The app looks for newer rules.", load: null },
      { line: "Rules saved yesterday. The app looks for newer rules.", load: null },
      { line: "Rules saved on Dec 20, 5 days ago. The app looks for newer rules.", load: null }]);
  });
  it("newer ones are here: still how old these are, and a button", () => {
    expect(line({ phase: "ready", newest: false })).toEqual({ line: "Rules saved on Dec 20, 5 days ago. New data has been downloaded.", load: "Apply now" });
  });
  it("goes only when the server said that they are the newest: not in use again after a failed download, and not unasked", () => {
    expect([line({ phase: "current", newest: true }), keptRulesLine(null, null, 0), line({ phase: "current" })?.load, line({ phase: "current", newest: false })?.load]).toEqual([null, null, null, null]);
    expect([line({ phase: "current" }), line({ phase: "current", newest: false })]).toEqual([line(null), line(null)]);
  });
});
