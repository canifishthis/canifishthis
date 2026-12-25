// (T557 item 3 / T633 item 3) The gauge feed contract (app/tools/gauge-feed-contract.ts) on the worker's OWN output: a
// run on the committed recording, then index.json, obs.json and every station file the index lists are held to the same
// check the app's fixture feed is (tools/feed-contract.test.ts). A field the worker renames or adds fails here.
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gaugeFeedContract } from "../../../tools/gauge-feed-contract";
import { parseHourly, runGauges } from "../src/gauges/publish";
import { dirStore, fixtureFetch, loadRecording, readStation } from "../parity/gauges/node";
import { FEED_MIN_APP } from "../../../packages/core/src/feedFormats.generated";

const FIX = join(__dirname, "fixtures/gauges");

describe("the gauge feed contract on the worker's own output", () => {
  it("index.json, obs.json and every station file keep it", async () => {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-contract-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed"));
    await runGauges({ fetch: fixtureFetch(rec).fetch, feed, priv: dirStore(join(dir, "priv")), now: new Date(rec.now),
                      sleep: async () => {}, roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")) });
    const files: Record<string, unknown> = {};
    for (const name of ["index.json", "obs.json"]) files[name] = JSON.parse((await feed.get(name))!);
    const stations = Object.keys((files["index.json"] as { stations: object }).stations);
    for (const st of stations) files[`${st}.json`] = JSON.parse((await readStation(feed, st))!);
    expect(stations.length).toBeGreaterThan(10);
    expect(gaugeFeedContract(files)).toEqual([]);
    // (T676 item 2) the index names the oldest app that reads it (pipeline/common/feed_formats.py)
    expect((files["index.json"] as { minAppVersion?: string }).minAppVersion).toBe(FEED_MIN_APP.gaugeFeed);
    // and obs.json and every station file (the background check reads obs.json alone; the gate reads each file's own)
    const stamps = Object.entries(files).filter(([n]) => n !== "index.json")
      .map(([n, d]) => [n, (d as { minAppVersion?: string }).minAppVersion]);
    expect(stamps.length).toBe(stations.length + 1);
    expect(stamps.filter(([, v]) => v !== FEED_MIN_APP.gaugeFeed)).toEqual([]);
    // (T1299) the worker writes the day's flow move beside a ranked flow, and only there; the format and its oldest app stay
    const idx = files["index.json"] as { stations: Record<string, Record<string, unknown>> };
    const days = Object.values(idx.stations).flatMap((r) => Object.values((r.ahead ?? {}) as Record<string, Record<string, unknown>>));
    const moved = days.filter((d) => "move" in d);
    expect(moved.length).toBeGreaterThan(20);
    expect(moved.every((d) => typeof d.move === "number" && (d.move as number) > 0 && "discharge" in d)).toBe(true);
    expect(new Set(moved.map((d) => (d.move as number) > 1.1 ? "up" : (d.move as number) < 1 / 1.1 ? "down" : "same")).size).toBeGreaterThan(1);
    // the check bites: a renamed field, an untagged file, a move that is not a ratio
    const [first] = stations;
    // (T1694) obs.json's list names only stations it carries
    expect(gaugeFeedContract({ ...files, "obs.json": { ...(files["obs.json"] as object), offRecord: ["no-such"] } }))
      .toEqual(["obs.json: offRecord is not a list of its own stations"]);
    expect(gaugeFeedContract({ ...files, "obs.json": { ...(files["obs.json"] as object), ice: ["no-such"], tidal: { "no-such": 1 } } }))
      .toEqual(["obs.json: ice is not a list of its own stations", "obs.json: tidal is not an average level, or null, of its own stations"]);
    const renamed = { ...idx, stations: { ...idx.stations, [first!]: { ...idx.stations[first!], pct: 0.5 } } };
    expect(gaugeFeedContract({ ...files, "index.json": renamed }))
      .toEqual([`index.json ${first}: 'pct' is not a key the app reads`]);
    const withAhead = stations.find((st) => idx.stations[st]!.ahead)!;
    const ah = idx.stations[withAhead]!.ahead as Record<string, Record<string, unknown>>;
    const bad = { ...idx, stations: { ...idx.stations, [withAhead]: { ...idx.stations[withAhead], ahead: { ...ah, "1": { ...ah["1"], move: 0 } } } } };
    expect(gaugeFeedContract({ ...files, "index.json": bad })).toEqual([`index.json ${withAhead}: ahead 1 move is not a positive ratio`]);
    const doubt = { ...idx, stations: { ...idx.stations, [withAhead]: { ...idx.stations[withAhead], ahead: { "1": { level: 0.5, far: true, apart: true } } } } };
    expect(gaugeFeedContract({ ...files, "index.json": doubt }))
      .toEqual([`index.json ${withAhead}: ahead 1 far is not true beside a flow`, `index.json ${withAhead}: ahead 1 apart is not true beside a flow`]);
    const { format: _f, ...untagged } = files[`${first}.json`] as Record<string, unknown>;
    expect(gaugeFeedContract({ ...files, [`${first}.json`]: untagged }))
      .toEqual([`${first}.json: the gauge feed's station file names no format; this app reads gauge-feed/1`]);
  });
});

// (T554 item 1) `recent` ends on the newest reading: thinned from the head (every 6th row), the newest row could trail
// `at` by up to 25 min, and obs.json and an alert's check read the older value.
describe("a station's recent rows", () => {
  it("are every sixth row and then the newest reading with a number", () => {
    const head = "ID,Date,Water Level / Niveau d'eau (m),Discharge / Débit (cms)\n";
    const rows = Array.from({ length: 10 }, (_, i) => `08MF005,2026-11-11T0${i}:00:00Z,${1 + i / 10},${10 + i}`);
    const csv = head + [...rows, "08MF005,2026-11-11T10:00:00Z,,"].join("\n") + "\n";
    const r = parseHourly("08MF005", csv)!;
    expect(r.at).toBe("2026-11-11T09:00:00Z");
    expect(r.recent.map((x) => x[0])).toEqual(["2026-11-11T00:00:00Z", "2026-11-11T06:00:00Z", "2026-11-11T09:00:00Z"]);
    expect(r.recent.at(-1)).toEqual(["2026-11-11T09:00:00Z", 1.9, 19]);
  });
});
