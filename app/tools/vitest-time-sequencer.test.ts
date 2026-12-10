/**
 * (T1493 step 2, lane A) CI's vitest legs are cut by measured time (`tools/vitest-time-sequencer.mjs`): longest file
 * first to the least-loaded leg. Every file lands in exactly one leg (the partition itself is proved through vitest by
 * `tools/vitest-shards.mjs N` on every CI leg); here, the cut's own rules and the committed times' balance.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fileTimes, splitProjects } from "./vitest-shards.mjs";
import { loadTimes, PER_FILE, plan } from "./vitest-time-sequencer.mjs";

describe("the time cut (T1493)", () => {
  it("puts each file in one leg, longest first to the least-loaded leg, ties to the lowest", () => {
    const t: Record<string, number> = { a: 10, b: 6, c: 5, d: 4, e: 1 };
    const { leg, load } = plan(Object.keys(t), 2, (k: string) => t[k]);
    expect(Object.fromEntries(leg)).toEqual({ a: 0, b: 1, c: 1, d: 0, e: 1 });
    expect(load).toEqual([14, 12]);
  });
  it("gives a file it has no time for the median, and is the same whatever order the files come in", () => {
    const t: Record<string, number> = { a: 9, b: 3, c: 1 };
    const keys = ["new", "a", "b", "c"];
    const { load } = plan(keys, 2, (k: string) => t[k]);
    expect(load.reduce((x: number, y: number) => x + y, 0)).toBe(16);                 // "new" counted as 3
    expect(plan([...keys].reverse(), 2, (k: string) => t[k]).leg).toEqual(plan(keys, 2, (k: string) => t[k]).leg);
  });
  it("the committed times cut 6 legs within 15 % of each other (the plan's balance target)", () => {
    const times = loadTimes();
    expect(Object.keys(times).length).toBeGreaterThan(500);
    const { load } = plan(Object.keys(times), 6, (k: string) => times[k], PER_FILE);
    expect((Math.max(...load) - Math.min(...load)) / Math.max(...load)).toBeLessThan(0.15);
  });
  it("counts each file's own start-up, so many small files do not pile into one leg (PR 753's first run: 675 files, 548 s)", () => {
    const keys = ["big", ...Array.from({ length: 20 }, (_, i) => `small${i}`)];
    const time = (k: string) => (k === "big" ? 10 : 0.01);
    expect(plan(keys, 2, time).leg.get("small0")).toBe(1);                      // report times alone: all 20 in leg 2
    const { leg, load } = plan(keys, 2, time, 1);
    // big costs 11 s, each small 1.01 s: 31.2 s in all, so big + 5 small beside 15 small
    expect([...leg.values()].filter((l: number) => l === 0).length).toBe(1 + 5);
    expect(Math.abs(load[0] - load[1])).toBeLessThan(2);
  });
  it("reads CI's reports: the key is the path after the checkout's app/, each file's mean over the runs, rounded", () => {
    const r = (name: string, s: number, e: number) => ({ name, startTime: s, endTime: e });
    expect(fileTimes([{ testResults: [r("/home/runner/work/x/x/app/tools/a.test.ts", 0, 1234),
                                      r("/home/runner/work/x/x/app/packages/core/src/b.test.ts", 5, 105)] },
                      { testResults: [r("/elsewhere/c.test.ts", 0, 1), r("/w/app/tools/a.test.ts", 0, 1000)] }]))
      .toEqual({ "packages/core/src/b.test.ts": 0.1, "tools/a.test.ts": 1.1 });
  });
  it("cuts the slow tier's own files on 2 legs within 15 %, and every slow file has a time", () => {
    const times = loadTimes();
    const slow = Object.keys(times).filter((k: string) => /\.slow\.test\.tsx?$/.test(k));
    // every *.slow.test.* file in git has a time, and no time names a slow file that is gone
    const app = fileURLToPath(new URL("..", import.meta.url));
    const onDisk = execFileSync("git", ["ls-files", "*.slow.test.ts", "*.slow.test.tsx"], { cwd: app, encoding: "utf8" })
      .split("\n").filter(Boolean).sort();
    expect(onDisk.length).toBeGreaterThan(0);
    expect([...slow].sort()).toEqual(onDisk);
    const { load } = plan(slow, 2, (k: string) => times[k], PER_FILE);
    expect((Math.max(...load) - Math.min(...load)) / Math.max(...load)).toBeLessThan(0.15);
  });
  it("takes --project NAME pairs out of the arguments, in order", () => {
    expect(splitProjects(["6", "--project", "logic", "--ran", "2", "r.json", "--project", "render"]))
      .toEqual({ argv: ["6", "--ran", "2", "r.json"], project: ["logic", "render"] });
    expect(() => splitProjects(["6", "--project"])).toThrow(/needs a name/);
  });
});
