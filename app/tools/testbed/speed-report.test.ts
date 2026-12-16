/**
 * (T1524) The speed report: a planted 20 % slowdown is flagged, a nonsense number fails the sanity check, a spread wider
 * than the 10 % margin gets no verdict, and the GitHub steps are the ones said (a fake `gh`, never the network).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs module (it runs under node), imported for its functions
import { compare, metricsOf, report, sanity, spreadOf } from "./lib/speed.mjs";
// @ts-expect-error a plain .mjs script, imported for its functions
import { earlierTags, main } from "./speed-report.mjs";

type Speed = { device: { refreshHz: number; model: string }; cold: { activityMs: number; mapSettledMs: number }[]; memPeakMb: number;
               pan: Record<string, { arm: string; zoom: number; reps: { p50: number; p95: number; fps: number }[] }> };
/** A bench run as speed.mjs writes it: three cold starts, one arm at one zoom, three pan repeats; tight spreads. */
const bench = (k = 1): Speed => ({
  device: { refreshHz: 60, model: "sdk_gphone64_arm64" },
  cold: [{ activityMs: 900 * k, mapSettledMs: 3000 * k }, { activityMs: 910 * k, mapSettledMs: 3050 * k }, { activityMs: 905 * k, mapSettledMs: 3020 * k }],
  memPeakMb: Math.round(300 * k),
  pan: { "map.z12": { arm: "map", zoom: 12, reps: [{ p50: 17 * k, p95: 30 * k, fps: 55 / k }, { p50: 17.2 * k, p95: 31 * k, fps: 54 / k },
                                                  { p50: 17.1 * k, p95: 30.5 * k, fps: 55 / k }] } },
});
const TABS = [{ what: "first open: Run timing (Facts)", stalls: [80], askedToSaid: 400 },
              { what: "warm 1: Run timing (Facts)", stalls: [], askedToSaid: 60 }];
const baseline = () => report({ tag: "v0.12.0-rc.1" }, metricsOf(bench(), null), null).json;

describe("speed report (T1524)", () => {
  it("a run that makes sense has no nonsense, and against itself every metric is the same", () => {
    const m = metricsOf(bench(), TABS);
    expect(sanity(m)).toEqual([]);
    expect(compare(m, { metrics: m }).every((v: { verdict: string }) => v.verdict === "same")).toBe(true);
  });

  it("MUTATION: a planted 20 % slowdown is flagged SLOWER on every timed metric, fps too", () => {
    const r = report({ tag: "v0.12.1-rc.1", previousTag: "v0.12.0-rc.1" }, metricsOf(bench(1.2), null), baseline());
    const slow = r.slower.map((s: { id: string }) => s.id).sort();
    expect(slow).toEqual(["cold.activity", "cold.map", "memory.peak", "pan.map.z12.fps", "pan.map.z12.p50", "pan.map.z12.p95"]);
    expect(r.md).toMatch(/6 metric\(s\) more than 10 % slower/);
    // and 5 % slower is within the margin: nothing flagged
    expect(report({ tag: "v0.12.1-rc.1" }, metricsOf(bench(1.05), null), baseline()).slower).toEqual([]);
  });

  it("MUTATION: nonsense fails the sanity check and nothing is compared", () => {
    const zero = bench(); zero.cold[0]!.activityMs = 0;                                  // a 0 ms cold start
    const fast = bench(); fast.pan["map.z12"]!.reps[0]!.p50 = 5;                         // a frame faster than a 60 Hz refresh
    const over = bench(); over.pan["map.z12"]!.reps[1]!.fps = 200;                      // more frames than the screen shows
    const nan = bench(); nan.cold[1]!.mapSettledMs = Number.NaN;
    const hz = bench(); (hz.device as { refreshHz: number | null }).refreshHz = null;     // the refresh rate not read
    for (const [run, id] of [[zero, "cold.activity"], [fast, "pan.map.z12.p50"], [over, "pan.map.z12.fps"], [nan, "cold.map"],
                             [hz, "device.refresh"]] as const) {
      const r = report({ tag: "v0.12.1-rc.1" }, metricsOf(run, null), baseline());
      expect(r.nonsense.map((n: { id: string }) => n.id)).toEqual([id]);
      expect(r.json.verdicts).toEqual([]);
      expect(r.md).toMatch(/FAILED the sanity check/);
    }
  });

  it("a spread wider than the margin says so instead of a verdict", () => {
    const wide = bench(1.3); wide.cold = [{ activityMs: 900, mapSettledMs: 2000 }, { activityMs: 1500, mapSettledMs: 4000 }, { activityMs: 1200, mapSettledMs: 3000 }];
    expect(spreadOf([2000, 4000, 3000])).toBeCloseTo(0.667, 2);
    const v = compare(metricsOf(wide, null), baseline());
    expect(v.find((x: { id: string }) => x.id === "cold.map").verdict).toBe("noisy");
    expect(v.find((x: { id: string }) => x.id === "pan.map.z12.p95").verdict).toBe("slower");
  });

  it("(W46) a metric of the last report that this run lacks is said MISSING, never dropped", () => {
    const fewer = bench(); fewer.pan = {};                                       // the pan arms did not run
    const r = report({ tag: "v0.12.1-rc.1", previousTag: "v0.12.0-rc.1" }, metricsOf(fewer, null), baseline());
    expect(r.missing.map((m: { id: string }) => m.id).sort()).toEqual(["pan.map.z12.fps", "pan.map.z12.p50", "pan.map.z12.p95"]);
    expect(r.md).toMatch(/3 metric\(s\) of v0\.12\.0-rc\.1 not measured in this run/);
    expect(r.md).toMatch(/\| Pan map, z12: median frame time \| not measured .*MISSING/);
  });

  it("(T1569) the Conditions open from a map tap: a metric per water, first and warm, and a tap that never drew is nonsense", () => {
    const COND = [{ case: "chehalis", tap: 1, seen: 2400 }, { case: "chehalis", tap: 2, seen: 900 }, { case: "chehalis", tap: 3, seen: 920 },
                  { case: "norrish", tap: 1, seen: 700 }];
    const m = metricsOf(bench(), null, COND);
    const by = (id: string) => m.find((x: { id: string }) => x.id === id);
    expect(m.filter((x: { id: string }) => x.id.startsWith("cond.")).map((x: { id: string }) => x.id))
      .toEqual(["cond.chehalis.first", "cond.chehalis.warm", "cond.norrish.first"]);
    expect([by("cond.chehalis.first").value, by("cond.chehalis.warm").value, by("cond.norrish.first").value]).toEqual([2400, 910, 700]);
    expect(sanity(m)).toEqual([]);
    // MUTATION: twice as slow is flagged; a tap never drawn (`seen` null) fails the sanity check, never dropped
    const slow = report({ tag: "v0.12.1-rc.1", previousTag: "v0.12.0-rc.1" }, metricsOf(bench(), null, COND.map((r) => ({ ...r, seen: r.seen * 2 }))),
                        report({ tag: "v0.12.0-rc.1" }, m, null).json);
    expect(slow.slower.map((s: { id: string }) => s.id).sort()).toEqual(["cond.chehalis.first", "cond.chehalis.warm", "cond.norrish.first"]);
    const none = metricsOf(bench(), null, [...COND.slice(0, 2), { case: "chehalis", tap: 3, seen: null }, COND[3]]);
    expect(sanity(none).map((n: { id: string }) => n.id)).toEqual(["cond.chehalis.warm"]);
    // and the CLI reads cond-open.json beside speed.json
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "speed-test-"));
    fs.writeFileSync(path.join(dir, "speed.json"), JSON.stringify(bench()));
    fs.writeFileSync(path.join(dir, "cond-open.json"), JSON.stringify(COND));
    expect(main(["--run", dir, "--tag", "v0.12.1-rc.1", "--no-previous"], { gh: () => "", log: () => {}, err: () => {} })).toBe(0);
    expect(fs.readFileSync(path.join(dir, "speed-report.md"), "utf8")).toMatch(/\| Conditions from a map tap, chehalis, first open: tap to reading and chart on screen \| 2400 ms \|/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("(T1576) the app's size on the phone: four rows from storage.json's last reading; 20 % more is BIGGER; no reading is nonsense", () => {
    const STORE = [{ label: "after the bench", app_kb: 81_300, data_kb: 343_100, cache_kb: 2_560, total_kb: 426_960 }];
    const m = metricsOf(bench(), null, null, STORE);
    const sizes = m.filter((x: { id: string }) => x.id.startsWith("storage."));
    expect(sizes.map((x: { id: string; value: number }) => [x.id, x.value])).toEqual(
      [["storage.app", 83.3], ["storage.data", 351.3], ["storage.cache", 2.6], ["storage.total", 437.2]]);
    expect(sanity(m)).toEqual([]);
    // MUTATION: 20 % more user data is flagged and said BIGGER (never SLOWER); a reading without a number fails the sanity check
    const big = report({ tag: "v0.12.1-rc.1", previousTag: "v0.12.0-rc.1" },
                       metricsOf(bench(), null, null, [{ ...STORE[0], data_kb: STORE[0].data_kb * 1.2 }]), report({ tag: "v0.12.0-rc.1" }, m, null).json);
    expect(big.slower.map((s: { id: string }) => s.id)).toEqual(["storage.data"]);
    expect(big.md).toMatch(/\| Size on the phone: user data .*\| \*\*BIGGER\*\* \|/);
    expect(sanity(metricsOf(bench(), null, null, [{ label: "x" }])).map((n: { id: string }) => n.id))
      .toEqual(["storage.app", "storage.data", "storage.cache", "storage.total"]);
    // and the CLI reads storage.json beside speed.json
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "speed-test-"));
    fs.writeFileSync(path.join(dir, "speed.json"), JSON.stringify(bench()));
    fs.writeFileSync(path.join(dir, "storage.json"), JSON.stringify(STORE));
    expect(main(["--run", dir, "--tag", "v0.12.1-rc.1", "--no-previous"], { gh: () => "", log: () => {}, err: () => {} })).toBe(0);
    expect(fs.readFileSync(path.join(dir, "speed-report.md"), "utf8")).toMatch(/\| Size on the phone: total \| 437.2 MB \|/);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("compares with the newest earlier report; a final with finals only", () => {
    const list = () => ["v0.12.1-rc.2", "v0.12.1-rc.1", "v0.12.0", "v0.12.0-rc.1", "v0.11.0", "data/r-1"];
    expect(earlierTags("v0.12.1-rc.2", list)).toEqual(["v0.12.1-rc.1", "v0.12.0", "v0.12.0-rc.1", "v0.11.0"]);
    expect(earlierTags("v0.12.1", list)).toEqual(["v0.12.0", "v0.11.0"]);
  });

  it("the CLI writes both files, and --publish --dry-run says the gh commands without running gh", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "speed-test-"));
    fs.writeFileSync(path.join(dir, "speed.json"), JSON.stringify(bench(1.2)));
    fs.writeFileSync(path.join(dir, "tab-times.json"), JSON.stringify(TABS));
    const prev = path.join(dir, "prev.json");
    fs.writeFileSync(prev, JSON.stringify(baseline()));
    const log: string[] = [], err: string[] = [];
    const gh = () => { throw new Error("gh must not run in a dry run"); };
    const code = main(["--run", dir, "--tag", "v0.12.1-rc.1", "--previous-json", prev, "--previous-tag", "v0.12.0-rc.1", "--publish", "--dry-run"],
                      { gh, log: (s: string) => log.push(s), err: (s: string) => err.push(s) });
    expect(code).toBe(0);
    expect(err.join("\n")).toMatch(/SLOWER by 20 % .*cold\.map/);
    expect(log.join("\n")).toMatch(/would run: gh release upload v0\.12\.1-rc\.1 .*speed-report\.md .*speed-report\.json --clobber/);
    expect(log.join("\n")).toMatch(/gh release create v0\.12\.1-rc\.1 --verify-tag .*--prerelease/);
    expect(JSON.parse(fs.readFileSync(path.join(dir, "speed-report.json"), "utf8")).previousTag).toBe("v0.12.0-rc.1");
    // a nonsense run is refused before anything is published (exit 1)
    const bad = bench(); bad.memPeakMb = 0;
    fs.writeFileSync(path.join(dir, "speed.json"), JSON.stringify(bad));
    expect(main(["--run", dir, "--tag", "v0.12.1-rc.1", "--previous-json", prev, "--publish"], { gh, log: () => {}, err: () => {} })).toBe(1);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("--carry takes the rc's report onto the final tag through gh (download, create, upload)", () => {
    const calls: string[][] = [];
    const rcReport = report({ tag: "v0.12.1-rc.2", build: "abc" }, metricsOf(bench(), TABS), null).json;
    const gh = (a: string[]) => {
      calls.push(a);
      if (a[1] === "download") {
        if (a[2] !== "v0.12.1-rc.2") { throw Object.assign(new Error("x"), { stderr: "release not found" }); }
        fs.writeFileSync(path.join(a[a.indexOf("--dir") + 1]!, "speed-report.json"), JSON.stringify(rcReport));
        return "";
      }
      if (a[1] === "view") throw Object.assign(new Error("x"), { stderr: "release not found" });
      return "";
    };
    const code = main(["--carry", "v0.12.1-rc.2", "--tag", "v0.12.1", "--previous-tag", "v0.12.0", "--publish"], { gh, log: () => {}, err: () => {} });
    expect(code).toBe(0);
    expect(calls.map((c) => c.slice(0, 3).join(" "))).toEqual(["release download v0.12.1-rc.2", "release download v0.12.0",
                                                               "release view v0.12.1", "release create v0.12.1", "release upload v0.12.1"]);
    expect(calls[3]).not.toContain("--prerelease");
  });
});
