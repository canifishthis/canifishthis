// T225 node-only helpers for the gauge tests, the local dev feed and the timing script (never imported by src/): a
// directory-backed Store, a Fetch that serves a URL-keyed recording from memory, the seed copy and the comparison.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Fetch, Store } from "../../src/io";
import { parseShard } from "../../src/gauges/shards";
import { shardKeyOfStation } from "../../../../packages/core/src/gaugeShards";

export const FEEDS = resolve(dirname(new URL(import.meta.url).pathname), "../..");
export const REPO = resolve(FEEDS, "../../..");
export const PY = join(REPO, ".venv/bin/python");
/** (T556) The repo's Python, or a FAILURE that says how to get it. The DFO reader's parity suite compares the worker with
 *  the Python reference; without the venv it proved nothing and read as green (deploy/staging/feeds.sh deployed on that). Call it in the suite's `beforeAll`. */
export function needPython(py: string = PY): string {
  if (!existsSync(py))
    throw new Error(`${py} is missing: this suite compares the worker with the Python reference and never skips. `
      + "Make it at the repo root: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt -c constraints.txt");
  return py;
}

/** A Store over a directory (keys may hold "/"). `delete` too, like R2. */
export function dirStore(root: string): Store & { delete(key: string): Promise<void> } {
  mkdirSync(root, { recursive: true });
  return {
    async get(key) {
      const p = join(root, key);
      return existsSync(p) ? readFileSync(p, "utf-8") : null;
    },
    async put(key, body) {
      const p = join(root, key);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, body);
    },
    async delete(key) {
      rmSync(join(root, key), { force: true });
    },
  };
}

/** (T1337) a station's file text as the feed holds it now: inside its shard (null when the shard holds none). THROWS when the
 *  shard does not exist. */
export async function readStation(feed: Pick<Store, "get">, st: string): Promise<string | null> {
  const key = shardKeyOfStation(st);
  const t = await feed.get(key);
  if (t === null) throw new Error(`${key} does not exist`);
  return parseShard(key, t)[st] ?? null;
}

/** A Store held in memory (the timing runs: no disk in the measured path). */
export function memStore(init: Map<string, string> = new Map()): Store & { delete(key: string): Promise<void>; data: Map<string, string> } {
  const data = new Map(init);
  return {
    data,
    async get(key) {
      return data.has(key) ? data.get(key)! : null;
    },
    async put(key, body) {
      data.set(key, body);
    },
    async delete(key) {
      data.delete(key);
    },
  };
}

export function readTree(root: string, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  if (!existsSync(root)) return out;
  for (const name of readdirSync(root)) {
    const p = join(root, name);
    if (statSync(p).isDirectory()) for (const [k, v] of readTree(p, `${prefix}${name}/`)) out.set(k, v);
    else out.set(prefix + name, readFileSync(p, "utf-8"));
  }
  return out;
}

export interface Recording {
  now: string;
  urls: Map<string, { status: number; body: Uint8Array }>;
}

export function loadRecording(dir: string): Recording {
  const man = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf-8"));
  const urls = new Map<string, { status: number; body: Uint8Array }>();
  for (const [u, v] of Object.entries<any>(man.urls)) urls.set(u, { status: v.status, body: readFileSync(join(dir, "bodies", v.file)) });
  return { now: man.now, urls };
}

/** A Fetch over a recording: GETs served from memory, POSTs captured, unrecorded URLs a network error (and listed). */
export function fixtureFetch(rec: Recording): { fetch: Fetch; posts: Array<{ url: string; body: string }>; misses: string[] } {
  const posts: Array<{ url: string; body: string }> = [];
  const misses: string[] = [];
  const fetch: Fetch = async (url, init) => {
    if ((init?.method ?? "GET").toUpperCase() === "POST") {
      posts.push({ url, body: String(init?.body ?? "") });
      return new Response("ok", { status: 200 });
    }
    const got = rec.urls.get(url);
    if (!got) {
      misses.push(url);
      throw new TypeError("fetch failed (not recorded)");
    }
    if (got.status === 0) throw new TypeError("fetch failed (recorded network failure)");
    return new Response(got.body.length ? (got.body as unknown as BodyInit) : null, { status: got.status, headers: { "content-length": String(got.body.length) } });
  };
  return { fetch, posts, misses };
}

export function seedInto(fixtures: string, out: string): void {
  rmSync(out, { recursive: true, force: true });
  cpSync(join(fixtures, "seed"), out, { recursive: true });
  rmSync(join(out, "edits.json"), { force: true });
}

// ------------------------------------------------------------------------------------------------ comparison ----

/** Deep equality of parsed JSON: numbers by value (-0 == 0), object keys as sets. First difference's path, or null;
 *  `a` is the saved answer, `b` the worker's now. */
export function firstDiff(a: unknown, b: unknown, path = "$"): string | null {
  if (typeof a === "number" && typeof b === "number") {
    if (a === b || (Number.isNaN(a) && Number.isNaN(b))) return null;
    // LIBM NOISE: the saved answers came from Python's math.exp/log (the platform libm), and V8's (fdlibm) may differ in
    // the last bit, which the percentile's interpolation (value - lo) / span can magnify a few times: within 1e-12
    // relative is that and not a difference
    if (Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b))) return null;
    return `${path}: saved ${a} now ${b}`;
  }
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return a === b ? null : `${path}: saved ${JSON.stringify(a)?.slice(0, 80)} now ${JSON.stringify(b)?.slice(0, 80)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${path}: array vs object`;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    if (a.length !== bb.length) return `${path}: length saved ${a.length} now ${bb.length}`;
    for (let i = 0; i < a.length; i++) {
      const d = firstDiff(a[i], bb[i], `${path}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  const sa = new Set(ka);
  for (const k of kb) if (!sa.has(k)) return `${path}.${k}: only now`;
  for (const k of ka) {
    if (!(k in (b as object))) return `${path}.${k}: only saved`;
    const d = firstDiff((a as any)[k], (b as any)[k], `${path}.${k}`);
    if (d) return d;
  }
  return null;
}
