/**
 * THE RELEASE LOADER (P11): the app's one way to the data. Every file opens on first need and is held after that; the
 * paint is decoded once. Platform-free: the two things that differ are injected.
 *
 *   web      `source` = fetchVerified from `${base}${url}` (Cache Storage by immutable url, cache.web.ts); `open` = sql.js
 *            over the bytes. Lazy: paint first, core next, water + regs-<region> on the first water in a region (a tap in
 *            another region fetches that region's file), regs-sid + down on the first unnamed tap, geo with the first
 *            water map or "show on the map", near / conditions / climate on first use (T182).
 *   native   `source` = the installed file (install.ts put every file on disk, sha-verified); `open` = expo-sqlite in place.
 *
 * Every SQLite file is checked on open: its meta.format is the manifest's and its meta.section_handles the release's.
 */
import { openProbe } from "../openProbe";
import { oneShot } from "../sha256";
import { decodeTileKeys, TILE_KEYS_FILE, type TileKeysMap } from "../tileKeys";
import { decodeAccessFile, decodeAccessTags, type AccessTagsFile, decodeLakeFacts, decodeWaterFacts, WATER_FACTS_FILE, type WaterFacts, decodeMethod, decodeMethodAsync, decodePaint, decodePaintAsync, decodeFlowArea, decodeFlowSmall, decodeFlowOwn,
         decodeSalmonHead, decodeSalmonShard, decodeSalmonShardAsync, salmonFacts, type LakeFacts, type MethodFacts, type Paint, type SalmonFacts, type SalmonShard,
         type SectionAccess, now, reportFailure, environmentError } from "@app/core";
import { NetError } from "../net/fetch";
import type { Db } from "../sql/db";
import type { Manifest } from "../manifest";
import { type Region } from "../pack.generated";
import { covers, routedDb, sliceKeys, type SliceKeys, type Sliced } from "./focus";

/** (T211) the DFO salmon: a head (`salmon/4`) and one slice per bundle region (`salmon-<r>`, `x`: a section in none —
 *  owner 2026-10-28); (T213) bait ban / fly only per day (`method/1`) */
export type SalmonSlice = `salmon-${Region}` | "salmon-x";
type BinName = "salmon" | SalmonSlice | "method" | "water-facts" | "access-tags" | "tile-keys";

export type FileName = "paint" | "flow-area" | "flow-small" | "flow-own" | "lake-facts" | "access" | "core" | "near" | "water" | `regs-${Region}` | "regs-sid" | "cw-through"
  | `core-${Region}` | `water-${Region}` | "water-shared"
  | BinName
  | "conditions" | "down" | "climate" | "geo" | "lines";
export type DbName = Exclude<FileName, "paint" | "flow-area" | "flow-small" | "flow-own" | "lake-facts" | "access" | BinName>;

export interface ReleaseSource {
  /**
   * The RAW (decoded, verified) bytes of a release file. (T254) `ahead`: fetched ahead of need (a prefetch), so on a poor
   * line it waits behind what the reader asked for (`@app/data` net `PRIORITY`); a source with no order ignores it.
   */
  /** `extra`: (T1747) an answer file asked for by something that is no answer (the map's salmon colours): it takes an extra's turn,
   *  until something asks for it as an answer. */
  bytes(name: FileName, o?: { ahead?: boolean; extra?: boolean }): Promise<Uint8Array>;
  /** Whether the file can be read with no download (the web's release cache, or its memory when the browser refused to keep
   *  it); absent: the source keeps nothing it can be asked about (a phone's installed set, a test). */
  stored?(name: FileName): Promise<boolean>;
  /** (T238, T1706) Whether the file is KEPT on this device between visits: never a file held in memory for this visit. */
  kept?(name: FileName): Promise<boolean>;
}
/**
 * Open one SQLite file. `bytes` fetches the verified file (the web opens it in sql.js); an opener that reads the file
 * in place (native: expo-sqlite on the installed copy) never calls it, so nothing is read into memory.
 */
export type Opener = (name: DbName, bytes: () => Promise<Uint8Array>) => Promise<Db>;

export class ReleaseError extends Error {}

export interface ReleaseLoader {
  readonly release: string;
  /** The manifest the files are checked against (its edition, tiles and versions). */
  readonly manifest: Manifest;
  readonly handles: string;
  db(name: DbName): Promise<Db>;
  /**
   * The release's paint, decoded once (the first caller's `sliceMs` decides the decode's slice: (T741) a launch passes
   * `LAUNCH_SLICE_MS`, everything else the default `SLICE_MS`).
   */
  paint(o?: { sliceMs?: number }): Promise<Paint>;
  /** The target areas, in paint section order (opened with Conditions). */
  flowArea(): Promise<Float64Array>;
  /**
   * (T823) Per paint section (flow-area's order), the bitmask over its panel's members by `ord` whose reading carries the
   * small-water sentence (`flow-small`). Null when the manifest names no such file (a release cut before T823: no bits,
   * said by the manifest, never by a failed read); a file that is there and does not decode fails, as flow-area does.
   */
  flowSmall(): Promise<Uint32Array | null>;
  /**
   * (T679 #8) Per paint section, the bitmask over its panel's members by `ord` that stand on the section's own water
   * (`flow-own`). Null when the manifest names no such file (the heading then decides as before, said by the manifest).
   */
  flowOwn(): Promise<Uint32Array | null>;
  /** The lake modes' values (`lakes`), checked against the release's handles; null when the manifest names none. */
  lakes(): Promise<LakeFacts | null>;
  /**
   * (T1332) THE WATER FACTS (`water-facts`, one file of every table), checked against the release's handles and its
   * core's items digest (`core` meta.items_digest: ords are per release). Null when the manifest names no such file (a
   * release cut before it: said by the manifest, never by a failed read); a file that is there and does not decode fails
   * the read, as every other file does.
   */
  waterFacts(): Promise<WaterFacts | null>;
  /**
   * (T1358, T1357) THE ACCESS TAGS (`access-tags`, format `access-tags/1`): every page's tags and tap sentence, written
   * whole by Python, checked against the release's handles and its core's items digest. Null when the manifest names no
   * such file (a release cut before it: said by the manifest, never by a failed read); a file that is there and does not
   * decode fails the read.
   */
  accessTags(): Promise<AccessTagsFile | null>;
  /**
   * (T1446) THE TILE KEYS (`tile-keys`, format `tile-keys/1`): the tiles' feature key -> this release's handle, checked
   * against the release's handles (`decodeTileKeys`). Null when the manifest names no such file: tiles whose ids are
   * the handles themselves. A file that is there and does not decode fails the read (the map then resolves nothing).
   */
  tileKeys(): Promise<TileKeysMap | null>;
  /** (T211) The DFO salmon (`salmon` + slices), checked against the release's handles; null when the manifest names none.
   *  `regions`: the bundle regions whose slices to read (a page's card: its own — owner 2026-10-28); none given: every
   *  slice (the Salmon map). Each file is fetched once and shared by every answer that reads it. */
  salmon(regions?: readonly Region[]): Promise<SalmonFacts | null>;
  /** (T1651) The same read with NO live feed over it (`withLiveSalmon` lays the feed over `salmon` alone): for a start that must
   *  not wait on the network's DFO feed (`@app/ui/place` `entriesShown`). */
  shippedSalmon(regions?: readonly Region[]): Promise<SalmonFacts | null>;
  /** (T213) Bait ban / fly fishing only per section and day (`method`), checked against the release's handles; null when
   *  the manifest names none (a release cut before T213). What the map's "Bait & fly" colouring reads. */
  method(): Promise<MethodFacts | null>;
  /**
   * (T54) The gentler access tiers (`access`: permit-only land, reserves, private land), checked against the release's
   * handles; null when the manifest names none. Opened with a Regulations page; the no-access rows are paint's.
   */
  access(): Promise<SectionAccess | null>;
  /** The regions an answer key's frames are in (water.akey_region; loaded with water). */
  regionsOf(akey: number): Promise<Region[]>;
  /** The region file holding an akey's frames (the first of its regions; every one of them holds them). */
  regionDb(akey: number): Promise<Db>;
  /**
   * (T256) The region the reader is looking at (web: the map's), or null. A read of core / water through `routed` that
   * its slice covers (`focus.ts`) reads `core-<r>` / `water-<r>` instead of the whole file, unless the whole file is
   * already here. A release cut without slices, or a phone, ignores it.
   */
  focus(region: Region | null): void;
  /** (T256) core or water, each read routed to the whole file or a slice that covers it (`focus.ts`). */
  routed(name: Sliced): Db;
  /** (T256) The file a read naming `keys` goes to: the whole file when it is here or no slice covers the keys. */
  dbFor(name: Sliced, keys: SliceKeys | null): Promise<Db>;
  /**
   * (T737, 2026-11-15) Open the FOCUS region's slice of `name` now, before any read names its keys: an unnamed tap's
   * answer key comes out of `regs-sid` (1.2 MB), and only then did its water read go to the 0.17 MB `water-<r>` — in
   * series. Nothing when no region is focused, the whole file is here, or the release cuts no such slice. Optional: a
   * fake loader has none.
   */
  warmSlice?(name: Sliced): Promise<void>;
  /** Which files have been opened so far (the web's lazy-load test reads this). */
  opened(): readonly FileName[];
  /**
   * (T360) Android asked for memory back (`onTrimMemory`): every open database's page cache is shrunk (the files stay
   * open; the next read fills it again). The decoded files are not dropped: the screens showing them hold them. Resolves
   * to how many were shrunk; rejects with the first that failed (the caller reports it).
   */
  trim(): Promise<number>;
  /**
   * (T360) Close every database connection not read (nor shrunk) for `idleMs` and not in use now. The handles stay good:
   * the next read opens the file again, checked again. Resolves to how many were closed; rejects with the first close
   * that failed, after every close was tried (the caller reports it).
   */
  closeIdle(idleMs: number): Promise<number>;
  /**
   * (T186) Fetch a file's bytes ahead of need WITHOUT opening it: the source's own fetch, so it lands in the release
   * cache the later open reads (web; a phone's files are installed and never prefetched). Once per file per loader.
   */
  prefetch(name: FileName): Promise<void>;
  /** (T1104) A resume: the files the server refused are asked for again (until then a refusal is kept, whoever asks). The web's: a phone reads installed files, so no refusal arises there. Optional: a fake loader has none. */
  forgetRefused?(): void;
  /** Whether a file was prefetched or opened already. */
  prefetched(name: FileName): boolean;
  /**
   * (T238) Whether a file is kept on this device between visits (the web's release cache, by its immutable url); null
   * when the source cannot say (a phone holds its whole installed set; a test). Optional: a fake loader says nothing.
   */
  stored?(name: FileName): Promise<boolean | null>;
}

/**
 * (T287) A big decode (paint ~150 ms on a phone, method ~50, a salmon slice ~35) runs IN SLICES (`@app/core` sliced.ts):
 * the JS thread is never held for long, so a release swapped in or a first install opening never freezes the screen.
 * The test bed's "before" build (`oneShot`) decodes in one go, as before.
 */
function decoded<T>(label: string, now: () => T, sliced: () => Promise<T>): Promise<T> {
  return oneShot() ? Promise.resolve(openProbe.work(label, now)) : openProbe.workAsync(label, sliced);
}

export function releaseLoader(m: Manifest, source: ReleaseSource, open: Opener,
                              o: { now?: () => number } = {}): ReleaseLoader {
  const clock = o.now ?? now;
  const handles = Object.values(m.files)[0]?.section_handles ?? "";
  const dbs = new Map<DbName, Promise<Db>>();
  const order: FileName[] = [];
  let paint: Promise<Paint> | null = null, area: Promise<Float64Array> | null = null;
  let small: Promise<Uint32Array | null> | null = null;
  let own: Promise<Uint32Array | null> | null = null;
  let lakes: Promise<LakeFacts | null> | null = null;
  let facts: Promise<WaterFacts | null> | null = null;
  let tags: Promise<AccessTagsFile | null> | null = null;
  let keys: Promise<TileKeysMap | null> | null = null;
  let salmonHead: Promise<SalmonFacts["payload"]> | null = null;
  const slices = new Map<string, Promise<SalmonShard>>();
  const salmonMemo = new Map<string, { head: SalmonFacts["payload"]; read: SalmonShard[]; facts: SalmonFacts }>();
  let method: Promise<MethodFacts | null> | null = null;
  let access: Promise<SectionAccess | null> | null = null;
  let regions: Promise<Map<number, Region[]>> | null = null;
  /** (T1104) files the server REFUSED (HTTP 4xx but 408 / 425 / 429, which are "try later" and retry like a 5xx), held
   *  for this session leg: whoever asks next gets the same refusal with no request. Reported once, here, at the first;
   *  every caller (the first too) gets a copy marked shown-not-reported, so a caller's own `reportFailure` adds no second
   *  report. `forgetRefused` (a resume) clears it. */
  const refused = new Map<FileName, unknown>();
  const isRefusal = (e: unknown) => e instanceof NetError && e.kind === "http" && e.status !== null && e.status >= 400 && e.status < 500
    && e.status !== 408 && e.status !== 425 && e.status !== 429;
  const fetchBytes = (name: FileName, o?: { ahead?: boolean; extra?: boolean }): Promise<Uint8Array> => {
    if (refused.has(name)) return Promise.reject(refused.get(name));
    return source.bytes(name, o).catch((e: unknown) => {
      if (!isRefusal(e)) throw e;
      if (!refused.has(name)) {
        const n = e as NetError;
        reportFailure(n);
        refused.set(name, environmentError(new NetError(n.message, n.kind, n.status, n.attempts)));
      }
      throw refused.get(name);
    });
  };
  /** (T1747) the salmon files on their way as the map's extras: a page that asks for one raises it to an answer (`raise`) */
  const extras = new Set<FileName>();
  const coming = (name: FileName, o: { extra: boolean }): Promise<Uint8Array> => {
    if (o.extra) extras.add(name);
    return fetchBytes(name, o).finally(() => { extras.delete(name); });
  };
  const raise = (name: FileName, extra: boolean): void => {
    if (!extra && extras.delete(name)) void source.bytes(name);   // the same download, its first asker is told of a failure
  };
  const touch = (n: FileName) => { if (!order.includes(n)) order.push(n); };
  /** (T1706) the file did not open: it is not one this session has opened (`opened`, `prefetched`), and may be fetched ahead */
  const untouch = (n: FileName) => { const i = order.indexOf(n); if (i >= 0) order.splice(i, 1); };
  const ahead = new Map<FileName, Promise<void>>();
  /** (T737) the files a prefetch has finished: in the release cache, so an open reads them without waiting */
  const aheadDone = new Set<FileName>();
  /** (T737) the files whose open has FINISHED (a whole file still opening does not hold a read its slice answers) */
  const openDone = new Set<DbName>();
  let focused: Region | null = null;
  /** (T256) the slices opened so far, per file, in the order opened (a slice once read keeps answering what it covers) */
  const slicesOpen: Record<Sliced, Region[]> = { core: [], water: [] };
  const sliceOf = (name: Sliced, r: Region) => `${name}-${r}` as DbName;
/** (T370) the web file of the region-wide water tables, cut beside the slices (pipeline `slices.WATER_SHARED`) */
const WATER_SHARED: DbName = "water-shared";
  /**
   * Whether the whole file is here (opened, prefetched to the end, or kept in this browser): then it is read.
   * (T737) A whole file still being fetched AHEAD (the background prefetch) is NOT here: a tap read it, so the first tap
   * a few seconds after the map painted waited for the whole 2.5 MB `water` (8-9 s on staging, measured) instead of its
   * region's 0.17 MB slice. The slice answers now, the prefetch goes on beside it, and once it is in the whole file reads.
   * (T737, 2026-11-15) Nor is a whole file still being OPENED: the in-season check (`itemOrd` of every water a notice
   * names, province-wide) opens the whole 1.5 MB `core` a few seconds after paint, and a Region 2 tap then waited for it
   * (9.4 s on staging, measured) though `core-2` held its answer. Only a finished open counts.
   */
  const wholeHere = async (name: Sliced): Promise<boolean> =>
    openDone.has(name) || aheadDone.has(name) || (source.stored ? await source.stored(name).catch(() => false) : false);

  /**
   * (T360) A file's ONE handle: what `db()` hands out and every reader keeps. Its connection may be closed while idle
   * (`closeIdle`, on a trim) and the next read opens it again, checked again (0.1–0.3 ms on a phone: the file is opened
   * in place). A read or a shrink in flight is never closed under: each counts in `busy`, and a close waits for none of
   * them but skips a busy connection (closeIdle).
   */
  interface Conn { raw: Promise<Db> | null; last: number; busy: number }
  const conns = new Map<DbName, Conn>();
  const connect = (name: DbName, spec: NonNullable<Manifest["files"][string]>): Promise<Db> =>
    open(name, () => source.bytes(name)).then(async (d) => {
      const meta = Object.fromEntries((await d.all("SELECT k, v FROM meta")).map((r) => [r.k, r.v]));
      if (meta.format !== spec.format || meta.section_handles !== spec.section_handles)
        throw new ReleaseError(`${name}: format ${meta.format} / handles ${meta.section_handles} are not the manifest's ` +
                               `${spec.format} / ${spec.section_handles}`);
      return d;
    });
  /** Run `f` with the connection counted busy. */
  const busy = async <T>(c: Conn, f: () => Promise<T>): Promise<T> => {
    c.busy++;
    try { return await f(); }
    finally { c.busy--; c.last = clock(); }
  };
  /**
   * Close `c`'s connection: taken off the handle at once (synchronously, so no read starts on it while it closes), then
   * closed and the close awaited. True: closed; false: it never opened (its failure was the opener's to say). A driver
   * that cannot close keeps its connection on the handle and is not counted (a fake: every release driver closes).
   */
  const shut = async (c: Conn): Promise<boolean> => {
    const p = c.raw;
    if (!p) return false;
    c.raw = null;
    const d = await p.then((x) => x, () => null);
    if (!d) return false;
    if (!d.close) { if (c.raw === null) c.raw = p; return false; }
    await d.close();
    return true;
  };
  /** Every close of `jobs` run to its end; the count of real closes, or the first failure (after all were tried). */
  const settle = async (jobs: Promise<boolean>[]): Promise<number> => {
    const done = await Promise.allSettled(jobs);
    const failed = done.find((r): r is PromiseRejectedResult => r.status === "rejected");
    if (failed) throw failed.reason;
    return done.filter((r) => r.status === "fulfilled" && r.value).length;
  };
  const handle = (name: DbName, spec: NonNullable<Manifest["files"][string]>, first: Promise<Db>): Db => {
    const c: Conn = { raw: first, last: clock(), busy: 0 };
    conns.set(name, c);
    const use = <T>(f: (d: Db) => Promise<T>): Promise<T> => busy(c, async () => {
      if (!c.raw) {
        const p = connect(name, spec);
        c.raw = p;
        p.catch(() => { if (c.raw === p) c.raw = null; });
      }
      return f(await c.raw);
    });
    return {
      all: (sql, ...params) => use((d) => d.all(sql, ...params)),
      get: (sql, ...params) => use((d) => d.get(sql, ...params)),
    };
  };

  const db = (name: DbName): Promise<Db> => {
    const spec = m.files[name];
    if (!spec) return Promise.reject(new ReleaseError(`release ${m.data_release} has no file ${name}`));
    let p = dbs.get(name);
    if (!p) {
      touch(name);
      const first = connect(name, spec);
      p = first.then(() => handle(name, spec, first));
      p.then(() => { if (dbs.get(name) === p) openDone.add(name); }, () => { dbs.delete(name); untouch(name); });   // a failure is not cached: the next ask tries again
      dbs.set(name, p);
    }
    return p;
  };

  const loader: ReleaseLoader = {
    release: m.data_release,
    manifest: m,
    handles,
    db,
    paint(o) {
      if (!paint) {
        touch("paint");
        paint = source.bytes("paint").then((b) => decoded("decode paint", () => decodePaint(b, handles),
                                                          () => decodePaintAsync(b, handles, null, o?.sliceMs)));
        paint.catch(() => { paint = null; untouch("paint"); });
      }
      return paint;
    },
    async flowArea() {
      if (!area) {
        touch("flow-area");
        area = Promise.all([loader.paint(), source.bytes("flow-area")]).then(([p, b]) => openProbe.work("decode flow-area", () => decodeFlowArea(b, p.sectionCount)));
        area.catch(() => { area = null; untouch("flow-area"); });
      }
      return area;
    },
    flowSmall() {
      if (!small) {
        if (!m.files["flow-small"]) return Promise.resolve(null);
        touch("flow-small");
        small = Promise.all([loader.paint(), source.bytes("flow-small")])
          .then(([p, b]) => openProbe.work("decode flow-small", () => decodeFlowSmall(b, p.sectionCount)));
        small.catch(() => { small = null; untouch("flow-small"); });
      }
      return small;
    },
    flowOwn() {
      if (!own) {
        if (!m.files["flow-own"]) return Promise.resolve(null);
        touch("flow-own");
        own = Promise.all([loader.paint(), source.bytes("flow-own")])
          .then(([p, b]) => openProbe.work("decode flow-own", () => decodeFlowOwn(b, p.sectionCount)));
        own.catch(() => { own = null; untouch("flow-own"); });
      }
      return own;
    },
    lakes() {
      if (!lakes) {
        // (T1269) the file is `lake-facts`, never `lakes`: apps up to 0.9.0 read `lakes` and carry no depth credit
        if (!m.files["lake-facts"]) return Promise.resolve(null);
        touch("lake-facts");
        lakes = source.bytes("lake-facts").then((b) => openProbe.work("decode lakes", () => decodeLakeFacts(b, handles)));
        lakes.catch(() => { lakes = null; untouch("lake-facts"); });
      }
      return lakes;
    },
    waterFacts() {
      if (!facts) {
        if (!m.files[WATER_FACTS_FILE]) return Promise.resolve(null);
        touch(WATER_FACTS_FILE);
        // (T1332) the facts are keyed by core's ords: core says which items they are (its digest) and how many
        const core = db("core").then(async (d) => {
          const dig = await d.get("SELECT v FROM meta WHERE k = 'items_digest'");
          const n = await d.get("SELECT count(*) AS n FROM item");
          if (!dig?.v) throw new ReleaseError(`release ${m.data_release}: core has no items_digest, so its water facts cannot be checked`);
          return { items: String(dig.v), nItems: Number(n?.n) };
        });
        facts = Promise.all([core, source.bytes(WATER_FACTS_FILE)]).then(([c, b]) => openProbe.work("decode water facts",
          () => decodeWaterFacts(b, { handles, ...c })));
        facts.catch(() => { facts = null; untouch(WATER_FACTS_FILE); });
      }
      return facts;
    },
    accessTags() {
      if (!tags) {
        if (!m.files["access-tags"]) return Promise.resolve(null);
        touch("access-tags");
        // the rows are keyed by core's ords: core says which items they are (its digest)
        const core = db("core").then(async (d) => {
          const dig = await d.get("SELECT v FROM meta WHERE k = 'items_digest'");
          if (!dig?.v) throw new ReleaseError(`release ${m.data_release}: core has no items_digest, so its access tags cannot be checked`);
          return String(dig.v);
        });
        tags = Promise.all([core, source.bytes("access-tags")]).then(([items, b]) => openProbe.work("decode access tags",
          () => decodeAccessTags(b, { handles, items })));
        tags.catch(() => { tags = null; untouch("access-tags"); });
      }
      return tags;
    },
    tileKeys() {
      if (!keys) {
        const f = m.files[TILE_KEYS_FILE];
        if (!f) return Promise.resolve(null);
        touch(TILE_KEYS_FILE);
        keys = fetchBytes(TILE_KEYS_FILE).then((b) => decodeTileKeys(b, { handles, id: f.sha256.slice(0, 16) }));
        keys.catch(() => { keys = null; untouch(TILE_KEYS_FILE); });
      }
      return keys;
    },
    async salmon(want) {
      if (!m.files.salmon) return null;
      // (T1747) a page's own regions are part of its answer; the head alone or every slice is the map's, and waits behind a tap's files
      const turn = { extra: !want?.length };
      if (salmonHead) raise("salmon", turn.extra);
      else {
        touch("salmon");
        salmonHead = coming("salmon", turn).then((b) => openProbe.work("decode salmon", () => decodeSalmonHead(b, handles)));
        salmonHead.catch(() => { salmonHead = null; untouch("salmon"); });
      }
      const headP = salmonHead;
      const head = await headP;
      const all = (head.shards ?? []) as readonly string[];
      const asked = want ? all.filter((r) => want.includes(r as Region)) : all;
      const read = await Promise.all(asked.map((r) => {
        const name = `salmon-${r}` as SalmonSlice;
        let p = slices.get(r);
        if (p) raise(name, turn.extra);
        else {
          touch(name);
          p = coming(name, turn).then((b) => decoded(`decode ${name}`, () => decodeSalmonShard(b, handles), () => decodeSalmonShardAsync(b, handles)));
          p.catch(() => { slices.delete(r); untouch(name); });
          slices.set(r, p);
        }
        return p;
      }));
      // (T287) the same head and slices answer with the same object: a map handed it again relabels nothing
      const memo = salmonMemo.get(asked.join(","));
      if (memo && memo.head === head && memo.read.length === read.length && memo.read.every((x, i) => x === read[i])) return memo.facts;
      const facts = openProbe.work(`salmon facts ${asked.join(",")}`, () => salmonFacts(head, handles, read));
      salmonMemo.set(asked.join(","), { head, read, facts });
      return facts;
    },
    // this loader's own `salmon`: the live feed wraps a loader made from this one
    shippedSalmon: (want) => loader.salmon(want),
    method() {
      if (!method) {
        if (!m.files.method) return Promise.resolve(null);
        touch("method");
        method = source.bytes("method").then((b) => decoded("decode method", () => decodeMethod(b, handles), () => decodeMethodAsync(b, handles)));
        method.catch(() => { method = null; untouch("method"); });
      }
      return method;
    },
    access() {
      if (!access) {
        if (!m.files.access) return Promise.resolve(null);
        touch("access");
        access = source.bytes("access").then((b) => openProbe.work("decode access", () => decodeAccessFile(b, handles)));
        access.catch(() => { access = null; untouch("access"); });
      }
      return access;
    },
    async regionsOf(akey) {
      if (!regions) {
        // akey_region: region-wide, so `water-shared` answers it as well as water (T370; a release cut before it: any
        // slice, which then holds it whole)
        regions = loader.dbFor("water", { shared: true }).then(async (w) => {
          const out = new Map<number, Region[]>();
          for (const r of await w.all("SELECT akey, region FROM akey_region ORDER BY akey, region")) {
            const a = Number(r.akey);
            out.set(a, [...(out.get(a) ?? []), String(r.region) as Region]);
          }
          return out;
        });
        regions.catch(() => { regions = null; });
      }
      return (await regions).get(akey) ?? [];
    },
    async regionDb(akey) {
      const rs = await loader.regionsOf(akey);
      if (!rs.length) throw new ReleaseError(`akey ${akey} is in no region`);
      // a region already opened that holds this key wins: a tap in a region the reader is already in fetches nothing
      const held = rs.find((r) => dbs.has(`regs-${r}`));
      return db(`regs-${held ?? rs[0]!}`);
    },
    focus(region) { focused = region; },
    async warmSlice(name) {
      const r = focused;
      if (!r || !m.files[sliceOf(name, r)] || await wholeHere(name)) return;
      await db(sliceOf(name, r));
    },
    routed(name) { return routedDb((sql, p) => loader.dbFor(name, sliceKeys(name, sql, p))); },
    async dbFor(name, keys) {
      if (keys === null || await wholeHere(name)) return db(name);
      // (T370) the region-wide water tables are one web file; a release cut before it holds them in every slice
      const shared = name === "water" && m.files[WATER_SHARED] ? WATER_SHARED : null;
      if (keys.shared && shared) return db(shared);
      const tries = [...slicesOpen[name]];
      if (focused && !tries.includes(focused) && m.files[sliceOf(name, focused)]) tries.push(focused);
      for (const r of tries) {
        const d = await db(sliceOf(name, r));
        if (!slicesOpen[name].includes(r)) slicesOpen[name].push(r);
        if (await covers(name, d, keys)) return d;
      }
      // a string the region-wide tables name (an akey's kind, a place's label) is held by `water-shared`
      if (shared && keys.strs?.length && await covers(name, await db(shared), keys)) return db(shared);
      // a read of tables every water file holds whole (`meta`) with no slice open yet: the small shared file, never the
      // whole water (the address's regs store opens before the page's region is focused — the request walk, T129)
      if (shared && Object.keys(keys).length === 0) return db(shared);
      return db(name);
    },
    opened: () => order.slice(),
    async trim() {
      // only the open ones: a database still opening (or that failed), or closed, is not waited for. The shrink counts
      // as busy, so no close (an overlapping trim's) shuts the connection under it.
      let n = 0;
      for (const c of conns.values()) {
        if (!c.raw) continue;
        const raw = c.raw;
        n += await busy(c, async () => {
          const d = await raw.then((x) => x, () => null);
          if (!d?.shrink) return 0;
          await d.shrink();
          return 1;
        });
      }
      return n;
    },
    closeIdle(idleMs) {
      const t = clock();
      // checked and taken in one synchronous pass: a read starting meanwhile finds the connection gone and reopens
      return settle([...conns.values()].filter((c) => c.raw && c.busy === 0 && t - c.last >= idleMs).map(shut));
    },
    prefetch(name) {
      if (!m.files[name]) return Promise.reject(new ReleaseError(`release ${m.data_release} has no file ${name}`));
      let p = ahead.get(name);
      if (!p) {
        p = fetchBytes(name, { ahead: true }).then(() => { aheadDone.add(name); });
        p.catch(() => ahead.delete(name));        // a failure is not kept: the next ask (or the open) tries again
        ahead.set(name, p);
      }
      return p;
    },
    forgetRefused() { refused.clear(); },
    prefetched: (name) => ahead.has(name) || order.includes(name),
    async stored(name) {
      if (!m.files[name] || !source.kept) return null;
      return source.kept(name);
    },
  };
  return loader;
}
