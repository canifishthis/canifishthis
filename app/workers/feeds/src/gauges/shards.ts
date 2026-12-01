// (T1337) THE STATION FILES AS SHARDS. `feeds/live/<station>.json` is no longer an object: its text lives inside one of 16
// shard objects (`feeds/live/shards/<hex>.json`, `{ "<station>": "<file text>" }`, the rule in core `gaugeShards.ts`), and
// the data worker answers the old URL by slicing it out. R2 bills a write per object: a gauge run wrote ~430, now ~16.
//
// A RUN READS A SHARD ONCE, CHANGES ITS STATIONS IN MEMORY, AND WRITES IT BACK ONCE, only if one of its stations changed.
// Two runs that overlap read, change and write the same shard, so the write is conditional on the etag read (`writeMerged`,
// T558): the loser re-reads and lays ITS stations over what the winner wrote; a second conflict fails the run, naming the key.
//
// THE ONE-OFF MIGRATION: a shard that does not exist yet is built from the per-station objects the old runs left (the
// station's year-to-date `daily` record lives only in its file, so starting from nothing would lose it). It is loud (a log
// line), runs only where a caller asks (`migrate`), and goes when production has been migrated (T1337).
import { GAUGE_SHARDS, shardKey, shardOfStation } from "../../../../packages/core/src/gaugeShards";
import { isVersioned, readStored, writeMerged, type Store } from "../io";

const JSON_CT = { contentType: "application/json" };

interface Loaded {
  /** the shard's stations, text by id */
  map: Record<string, string>;
  /** the version tag read (null = the shard did not exist, or the store cannot version) */
  etag: string | null;
  /** the stations this run changed (written over a fresher copy of the shard on a conflict) */
  mine: Set<string>;
  /** the shard was built from the per-station objects this run, so it is written even when no station changed */
  migrated: boolean;
}

export interface ShardOptions {
  /** build a missing shard from the old per-station objects of these stations (the one-off migration); absent = a
   *  missing shard is an ERROR (`station` throws), never an empty answer */
  migrate?: { stations: () => Promise<readonly string[]> };
  log?: (s: string) => void;
}

/** A shard's stations, from its stored text. THROWS naming the key when it is not `{ station: text }`. */
export function parseShard(key: string, text: string): Record<string, string> {
  let j: unknown;
  try { j = JSON.parse(text); } catch (e) { throw new Error(`${key} is stored but does not parse (${e instanceof Error ? e.message : String(e)}); fix or delete it`); }
  return checkShard(key, j);
}
function checkShard(key: string, j: unknown): Record<string, string> {
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error(`${key} is not a shard (a JSON object of station texts)`);
  for (const [st, v] of Object.entries(j)) if (typeof v !== "string") throw new Error(`${key}: station ${st} is not a text`);
  return j as Record<string, string>;
}

export class StationShards {
  private readonly shards = new Map<number, Promise<Loaded>>();
  /** legacy per-station objects read by the migration */
  migratedStations = 0;
  constructor(private readonly feed: Store, private readonly o: ShardOptions = {}) {}

  private load(n: number): Promise<Loaded> {
    let p = this.shards.get(n);
    if (!p) { p = this.read(n); this.shards.set(n, p); }
    return p;
  }

  private async read(n: number): Promise<Loaded> {
    const key = shardKey(n);
    let found: { text: string; etag: string | null } | null;
    if (isVersioned(this.feed)) found = await this.feed.getVersioned(key);
    else { const t = await this.feed.get(key); found = t === null ? null : { text: t, etag: null }; }
    if (found) return { map: parseShard(key, found.text), etag: found.etag, mine: new Set(), migrated: false };
    if (!this.o.migrate) throw new Error(`feeds/live/${key} does not exist: the gauge run has not written the station shards yet`);
    const map: Record<string, string> = {};
    for (const st of await this.o.migrate.stations()) {
      if (shardOfStation(st) !== n) continue;
      const t = await this.feed.get(`${st}.json`);
      if (t !== null) { map[st] = t; this.migratedStations++; }
    }
    this.o.log?.(`  shards   ${key} did not exist: built from ${Object.keys(map).length} per-station file(s) (one-off migration, T1337)`);
    return { map, etag: null, mine: new Set(Object.keys(map)), migrated: true };
  }

  /** the station's file text, or null when its shard holds none */
  async station(st: string): Promise<string | null> {
    return (await this.load(shardOfStation(st))).map[st] ?? null;
  }

  /** this run's file for the station; nothing is written until `flush` */
  async put(st: string, text: string): Promise<void> {
    const l = await this.load(shardOfStation(st));
    if (l.map[st] === text) return;
    l.map[st] = text;
    l.mine.add(st);
  }

  /** write every shard a station changed in, once each; returns the number of objects written */
  async flush(): Promise<number> {
    // the migration covers EVERY shard, also one no station of this run read (every CSV of it answered 304): a shard left
    // unbuilt would leave its stations answering 404 once the data worker serves from shards
    if (this.o.migrate) for (let n = 0; n < GAUGE_SHARDS; n++) await this.load(n);
    let written = 0;
    for (let n = 0; n < GAUGE_SHARDS; n++) {
      const l = await this.shards.get(n);
      if (!l || (!l.mine.size && !l.migrated)) continue;
      const key = shardKey(n);
      const mine = Object.fromEntries([...l.mine].sort().map((st) => [st, l.map[st]!]));
      const body = (m: Record<string, string>) => Object.fromEntries(Object.keys(m).sort().map((st) => [st, m[st]!]));
      await writeMerged(this.feed, key, body(l.map), l.etag, (fresh) => body({ ...(fresh ? checkShard(key, fresh) : l.map), ...mine }), JSON_CT);
      l.mine.clear();
      l.migrated = false;
      written++;
    }
    return written;
  }
}

/** every station file of the feed as per-station keys (`<station>.json` → text): what a reader of the old layout saw */
export async function allStationTexts(feed: Store): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let n = 0; n < GAUGE_SHARDS; n++) {
    const t = await feed.get(shardKey(n));
    if (t === null) continue;
    for (const [st, text] of Object.entries(parseShard(shardKey(n), t))) out.set(`${st}.json`, text);
  }
  return out;
}

/** the stations a migration looks for: the ones asked this run and the ones the last index holds */
export async function stationsKnown(feed: Store, ids: readonly string[]): Promise<string[]> {
  const idx = await readStored<{ stations?: Record<string, unknown> }>(feed, "index.json");
  return [...new Set([...ids, ...Object.keys(idx?.stations ?? {})])].sort();
}
