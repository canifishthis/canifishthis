// The LOCAL DEV gauge feed (T1790): the feeds worker's own run, on this machine, into the folder serve-tiles.mjs serves.
// scripts/dev-build.sh calls it; nobody is served this feed but a developer.
//   node app/workers/feeds/parity/gauges/run.mjs parity/gauges/dev-feed.ts <feed folder> <roster file>
//
// The folder holds what an app asks for: index.json, obs.json and one <station>.json each. What the worker keeps in R2 in
// another shape or never serves (the shards, the runs archive, the temperature history, its caches) goes to
// `<folder>.private`, so deploy/*/upload.sh, which seeds the folder's *.json, never meets it.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Fetch } from "../../src/io";
import { runGauges, type GaugeSummary } from "../../src/gauges/publish";
import { parseShard } from "../../src/gauges/shards";
import { GAUGE_SHARDS, shardKey } from "../../../../packages/core/src/gaugeShards";
import { dirStore } from "./node";

export interface DevFeed { out: string; roster: string; fetch: Fetch; now: Date; log: (s: string) => void; sleep?: (ms: number) => Promise<void> }

export async function devFeed(d: DevFeed): Promise<GaugeSummary> {
  if (!existsSync(join(d.out, "clim.json")))
    throw new Error(`${join(d.out, "clim.json")} is missing: no gauge could be ranked. \`python -m pipeline build\` makes it (its clim stage).`);
  const open = dirStore(d.out);
  const priv = dirStore(`${d.out}.private`);
  const at = (key: string) => (key.startsWith("shards/") ? priv : open);
  const summary = await runGauges({
    // every part worked out again each run: a reused forecast would show the answer of the code before the last edit
    fetch: d.fetch, now: d.now, log: d.log, sleep: d.sleep, priv, changeAware: false,
    feed: { get: (k) => at(k).get(k), put: (k, b) => at(k).put(k, b), delete: (k: string) => at(k).delete(k) } as typeof open,
    roster: JSON.parse(readFileSync(d.roster, "utf-8")),
  });
  if (!summary.answered) throw new Error(`no gauge answered (${summary.asked} asked): the feed in ${d.out} is not new. Is this machine online?`);
  for (let n = 0; n < GAUGE_SHARDS; n++) {
    const text = await priv.get(shardKey(n));
    if (text !== null) for (const [st, file] of Object.entries(parseShard(shardKey(n), text))) await open.put(`${st}.json`, file);
  }
  return summary;
}

if (/run\.mjs$/.test(process.argv[1] ?? "")) {
  const [out, roster] = process.argv.slice(2);
  if (!out || !roster) throw new Error("dev-feed: name the feed folder and the roster file");
  await devFeed({ out: resolve(out), roster: resolve(roster), fetch, now: new Date(), log: (s) => console.log(s) });
}
