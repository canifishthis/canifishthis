// T830: the index's `reports` — which quantities a station reported live, ranked or not — is `liveQuantities`.
// The cases carry the answers the retired Python gave (T1790); then a run on the
// recording writes it for every station from the reading itself, and a 304 run keeps it (the
// change-aware cache test in gauges.robust compares whole entries). The recording's stations all have both bands, so the
// run's copy of clim.json takes 07FB002's level band away: Capilano's case, a level read live with nothing to rank it.
// Mutation pins: dropping the other-datum test in `liveQuantities` fails the vectors; writing `reports` from the ranks
// fails the recording run.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { liveQuantities, runGauges } from "../src/gauges/publish";
import { dirStore, fixtureFetch, loadRecording, readStation } from "../parity/gauges/node";

const FIX = join(__dirname, "fixtures/gauges");
type Case = [number | null, number | null, boolean, string[]];
const CASES: Case[] = [
  [25.7, 1.187, false, ["discharge", "level"]],    // Capilano at Canyon: both read, a flow band only
  [null, 0.308, false, ["level"]],                 // Nazko: a level only
  [12, null, false, ["discharge"]],
  [null, null, false, []],
  [118, 2.338, true, ["discharge"]],               // 08HD006: its level on another datum (T550)
  [null, 2.338, true, []],
  [0, 0, false, ["discharge", "level"]],           // a zero is a reading
];

describe("reports: the quantities a station reads live", () => {
  it("for every case", () => {
    expect(CASES.map(([q, h, o]) => liveQuantities(q, h, o))).toEqual(CASES.map((c) => c[3]));
  });
});

describe("reports on a run of the recording", () => {
  it("is what each station's reading carries, ranked or not", async () => {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-reports-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const climPath = join(dir, "feed/clim.json");
    const clim = JSON.parse(readFileSync(climPath, "utf-8"));
    delete clim.stations["07FB002"].level;
    writeFileSync(climPath, JSON.stringify(clim));
    const feed = dirStore(join(dir, "feed"));
    await runGauges({ fetch: fixtureFetch(rec).fetch, feed, priv: dirStore(join(dir, "priv")), now: new Date(rec.now),
                      sleep: async () => {}, changeAware: false,
                      roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")) });
    const idx = JSON.parse((await feed.get("index.json"))!);
    const unranked: string[] = [];
    for (const [st, e] of Object.entries<Record<string, unknown>>(idx.stations)) {
      const now = JSON.parse((await readStation(feed, st))!).now;
      const want = (["discharge", "level"] as const).filter((q) => now[q] !== null);
      expect(e.reports, st).toEqual(want);
      expect(Object.keys(e).slice(0, 3), st).toEqual(["percentile", "parameter", "reports"]);
      if (!e.ice && want.some((q) => !(q in e))) unranked.push(st); // (T2085) 07EA007 stands among iced rivers: no rank, and it says why
    }
    expect(unranked).toEqual(["07FB002"]);               // a level reported with no band to rank it
    expect(idx.stations["07FB002"].reports).toEqual(["discharge", "level"]);
  });
});
