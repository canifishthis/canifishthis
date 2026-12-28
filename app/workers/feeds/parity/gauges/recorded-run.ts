// One gauge run (runGauges) over a recorded fixture dir, with its output laid out one file per station so it can be held
// against the saved run (test/gauges.golden.test.ts, T1790).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runGauges } from "../../src/gauges/publish";
import { parseShard } from "../../src/gauges/shards";
import { dirStore, fixtureFetch, loadRecording, readTree, seedInto } from "./node";

export async function recordedRun(fixtures: string, notify?: string) {
  const work = mkdtempSync(join(tmpdir(), "gauges-recorded-"));
  try {
    seedInto(fixtures, work);
    const rec = loadRecording(fixtures);
    const ff = fixtureFetch(rec);
    const summary = await runGauges({
      fetch: ff.fetch,
      feed: dirStore(join(work, "feed")),
      priv: dirStore(join(work, "priv")),
      now: new Date(rec.now),
      roster: JSON.parse(readFileSync(join(fixtures, "roster.json"), "utf-8")),
      notifyUrl: notify ?? null,
      sleep: async () => {},
      changeAware: false, // the change-aware skip is tested on its own (test/gauges.robust.test.ts)
    });
    const files = readTree(join(work, "feed"));
    for (const [k, v] of readTree(join(work, "priv"))) files.set(`priv/${k}`, v);
    return { files, notes: layOut(files), summary, posts: ff.posts, misses: ff.misses };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** The stored layout undone, in place, so the saved run holds WHAT the feed says and not how it is packed (each step is
 * checked here, and its own rules are tested in gauges.shards and gauges.robust):
 *   - station files: their shards (shards/<hex>.json, T1337) laid out as <station>.json, over whatever per-station seed
 *     files the run did not touch (the migration reads them, nothing rewrites them);
 *   - temp_history.json: private (priv/temp_history.json), and the legacy public copy removed;
 *   - obs.json (T315): the same rows again for the phones; checked, then set aside;
 *   - the runs archive: append-only parts and day objects concatenated in key order into the month file. */
export function layOut(files: Map<string, string>): string[] {
  const notes: string[] = [];
  const shardKeys = [...files.keys()].filter((k) => /^shards\/[0-9a-f]{2}\.json$/.test(k)).sort();
  if (shardKeys.length) {
    for (const k of [...files.keys()]) if (/^\d{2}[A-Z]{2}\d{3}\.json$/.test(k)) files.delete(k);
    let n = 0;
    for (const k of shardKeys) {
      for (const [st, text] of Object.entries(parseShard(k, files.get(k)!))) { files.set(`${st}.json`, text); n++; }
      files.delete(k);
    }
    notes.push(`shards: ${shardKeys.length} shard object(s) laid out as ${n} station file(s)`);
  }
  const th = files.get("priv/temp_history.json");
  if (th !== undefined) {
    if (files.has("temp_history.json")) throw new Error("temp_history.json is still published");
    files.delete("priv/temp_history.json");
    files.set("temp_history.json", th);
    notes.push("temp_history.json: private");
  }
  const obs = files.get("obs.json");
  if (obs !== undefined) {
    const o = JSON.parse(obs);
    if (typeof o.fetchedAt !== "string" || typeof o.stations !== "object") throw new Error("obs.json: not an obs file");
    files.delete("obs.json");
    notes.push(`obs.json: ${Object.keys(o.stations).length} station(s)`);
  }
  files.delete("priv/runs/state.json");
  files.delete("priv/stations.cache.json");
  const pieces = [...files.keys()].filter((k) => /^priv\/runs\/\d{4}-\d{2}\//.test(k)).sort();
  for (const k of pieces) {
    const mk = `priv/runs/${k.split("/")[2]!}.jsonl`;
    files.set(mk, (files.get(mk) ?? "") + files.get(k)!);
    files.delete(k);
  }
  if (pieces.length) notes.push(`runs: ${pieces.length} append-only object(s) folded into the month file`);
  return notes;
}
