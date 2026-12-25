// T1790: THE WHOLE GAUGE RUN IS THE SAVED ONE. `runGauges` on the committed recording (fixtures/gauges: 22 stations:
// level-only, temperature, CLEVER/COFFEE/ELF, a first run, an archive refill, a 404 archive, a silent listed station, a
// hydat + roster notice sent through notify), same seed, same frozen clock, against fixtures/gauges-golden.json. That file
// was written by the Python publisher the worker was ported from, on the day it was retired; before that both ran here on
// every push (T225). Numbers agree to 1e-12 (libm).
//
// A DELIBERATE CHANGE OF THE FEED: `GAUGE_GOLDEN=write npx vitest run --root . test/gauges.golden.test.ts` in
// app/workers/feeds rewrites the file from the worker; read its diff before you commit it. Refused on CI.
// Mutation pins: BIG_POINTS 0.25 -> 0.2, and CLEVER's flood weight 1 -> 2, each fail here.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { firstDiff } from "../parity/gauges/node";
import { recordedRun } from "../parity/gauges/recorded-run";

const FIX = join(__dirname, "fixtures/gauges");
const GOLDEN = join(__dirname, "fixtures/gauges-golden.json");

/** the run's files as the golden holds them: parsed, a .jsonl as its lines, clim.json (the seed's own) left out */
function asSaved(files: Map<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of [...files.keys()].filter((f) => f !== "clim.json").sort())
    out[k] = k.endsWith(".jsonl") ? files.get(k)!.split("\n").filter(Boolean).map((l) => JSON.parse(l)) : JSON.parse(files.get(k)!);
  return out;
}

describe("the gauge run on the recording", () => {
  it("writes the saved files and sends the saved notices", async () => {
    const run = await recordedRun(FIX, "https://ntfy.sh/parity-test");
    const files = asSaved(run.files);
    const golden = JSON.parse(readFileSync(GOLDEN, "utf-8"));
    if (process.env.GAUGE_GOLDEN === "write") {
      if (process.env.CI) throw new Error("GAUGE_GOLDEN=write on CI: the saved run is only rewritten by hand");
      writeFileSync(GOLDEN, `{"_about":${JSON.stringify(golden._about)},\n"posts":${JSON.stringify(run.posts)},\n"files":{\n`
        + Object.entries(files).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n") + "\n}}\n");
      return;
    }
    expect(run.misses).toEqual([]);
    expect(run.posts).toEqual(golden.posts);
    expect(run.files.get("clim.json")).toBe(readFileSync(join(FIX, "seed/feed/clim.json"), "utf-8"));   // read, never written
    expect(Object.keys(files)).toEqual(Object.keys(golden.files));
    const wrong = Object.keys(files).map((f) => [f, firstDiff(golden.files[f], files[f])]).filter(([, d]) => d !== null);
    expect(wrong).toEqual([]);
    // the recording still exercises what it was cut for
    expect(Object.keys(files).length).toBe(25);
    expect(run.summary.answered).toBe(21);
    expect(run.summary.notify.sent).toEqual(["hydat:20260717", "roster:07EA005"]);
    expect(run.notes).toContain("temp_history.json: private");
    expect(run.notes.some((n) => /^runs: \d+ append-only/.test(n))).toBe(true);
  });
});
