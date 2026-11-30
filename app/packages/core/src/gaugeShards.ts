// (T1337) WHERE A GAUGE STATION'S FILE LIVES IN THE BUCKET. The URL an app, the SEO build and the share cards read stays
// `feeds/live/<station>.json`; what R2 holds is 16 SHARD objects (`feeds/live/shards/<hex>.json`), each a JSON object
// `{ "<station>": "<the station file's text, exactly as the gauge run made it>" }`. R2 bills a write per object, not per
// byte, and the run rewrote ~430 station files every 30 minutes; it now writes ~16. The feeds worker writes the shards, the
// data worker answers the station URL by slicing the station's text out of its shard. The two sides share this one rule.
// Pure and platform-free: imported by app/workers/feeds and deploy/staging/data-worker.js (which production runs too).

/** how many shard objects hold the province's stations (~1 MB each at 438 stations) */
export const GAUGE_SHARDS = 16;

/** a Water Survey of Canada station id: 08MF005 (the only `<id>.json` keys under feeds/live/ that are stations) */
export const STATION_ID = /^\d{2}[A-Z]{2}\d{3}$/;

/** the shard a station's file is in: a stable hash of its id (FNV-1a, 32 bit), never of anything that can change */
export function shardOfStation(station: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < station.length; i++) h = Math.imul(h ^ station.charCodeAt(i), 0x01000193) >>> 0;
  return h % GAUGE_SHARDS;
}

/** a shard's key under the feed prefix (`feeds/live/`): shards/00.json … shards/0f.json */
export const shardKey = (n: number): string => `shards/${n.toString(16).padStart(2, "0")}.json`;

/** the shard key of a station, under the feed prefix */
export const shardKeyOfStation = (station: string): string => shardKey(shardOfStation(station));
