/**
 * (T1493 step 2, lane A) CI'S VITEST LEGS CUT BY MEASURED TIME, not by file count.
 *
 * vitest's own `--shard=i/N` sorts the files by a hash of their path and gives each leg the same NUMBER of files, so a
 * leg that draws the system-text sweeps runs twice as long as one that does not (6 legs: 190-408 s, baseline.md). This
 * sequencer keeps vitest's `--shard=i/N` (CI's command, `tools/vitest-shards.mjs`'s partition proof, and the `--ran`
 * check all go through it unchanged) but cuts the legs as `pipeline/tests/shard.py` cuts pytest's: longest file first,
 * each to the leg with the least time so far (ties: the lowest leg). Times are `vitest-times.json` beside this file, per
 * file in seconds, written from CI's per-leg JSON reports by `node tools/vitest-shards.mjs --write-times <report>...`;
 * a file it does not name counts the median. Same files and same times on every runner: the same plan on every leg.
 *
 * Only `shard()` changes; the order inside a leg is vitest's own (`sort()`).
 */
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { BaseSequencer } from "vitest/node";

const APP = fileURLToPath(new URL("..", import.meta.url));
export const TIMES = fileURLToPath(new URL("./vitest-times.json", import.meta.url));

/** The committed per-file seconds (`{}` when the file is missing: every file then counts the same). */
export function loadTimes(path = TIMES) {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch (e) { if (e.code === "ENOENT") return {}; throw e; }
}

/**
 * (T1493) Seconds every file costs that its report's `endTime - startTime` does not count (its import, environment and
 * collection). Measured on PR 753's first run, cut by report times alone: legs of 83 and 675 files, each 309 s of report
 * time, took 254 s and 548 s; the difference is ~1.0 s of summed time per file (2 workers a leg). Without it the leg of
 * many small files ran longest.
 */
export const PER_FILE = 1.0;

/**
 * The leg (0-based) of each key, longest first to the least-loaded leg. `keys` are unique (`project:file`); `timeOf`
 * gives a key's seconds or undefined (then the median of the known ones, 1 when none is known); each file also costs
 * `perFile` seconds.
 */
export function plan(keys, n, timeOf, perFile = 0) {
  const known = keys.map(timeOf).filter((t) => typeof t === "number").sort((a, b) => a - b);
  const median = known.length ? known[Math.floor(known.length / 2)] : 1;
  const t = new Map(keys.map((k) => [k, (timeOf(k) ?? median) + perFile]));
  const order = [...keys].sort((a, b) => t.get(b) - t.get(a) || (a < b ? -1 : a > b ? 1 : 0));
  const load = Array(n).fill(0);
  const leg = new Map();
  for (const k of order) {
    let best = 0;
    for (let i = 1; i < n; i++) if (load[i] < load[best]) best = i;
    leg.set(k, best);
    load[best] += t.get(k);
  }
  return { leg, load };
}

/** A spec's file, relative to app/ (the key of `vitest-times.json`). */
const fileOf = (spec) => relative(APP, spec.moduleId);

export default class TimeSequencer extends BaseSequencer {
  async shard(files) {
    const { index, count } = this.ctx.config.shard;
    const times = loadTimes();
    const key = (s) => `${s.project.name}:${fileOf(s)}`;
    const { leg } = plan([...new Set(files.map(key))], count, (k) => times[k.slice(k.indexOf(":") + 1)], PER_FILE);
    return files.filter((s) => leg.get(key(s)) === index - 1);
  }
}
