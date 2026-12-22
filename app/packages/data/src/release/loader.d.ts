import { type TileKeysMap } from "../tileKeys";
import { type AccessTagsFile, type WaterFacts, type LakeFacts, type MethodFacts, type Paint, type SalmonFacts, type SectionAccess } from "@app/core";
import type { Db } from "../sql/db";
import type { Manifest } from "../manifest";
import { type Region } from "../pack.generated";
import { type SliceKeys, type Sliced } from "./focus";
/** (T211) the DFO salmon: a head (`salmon/4`) and one slice per bundle region (`salmon-<r>`, `x`: a section in none —
 *  owner 2026-10-28); (T213) bait ban / fly only per day (`method/1`) */
export type SalmonSlice = `salmon-${Region}` | "salmon-x";
type BinName = "salmon" | SalmonSlice | "method" | "water-facts" | "access-tags" | "tile-keys";
export type FileName = "paint" | "flow-area" | "flow-small" | "flow-own" | "lake-facts" | "access" | "core" | "near" | "water" | `regs-${Region}` | "regs-sid" | "cw-through" | `core-${Region}` | `water-${Region}` | "water-shared" | BinName | "conditions" | "down" | "climate" | "geo" | "lines";
export type DbName = Exclude<FileName, "paint" | "flow-area" | "flow-small" | "flow-own" | "lake-facts" | "access" | BinName>;
export interface ReleaseSource {
    /**
     * The RAW (decoded, verified) bytes of a release file. (T254) `ahead`: fetched ahead of need (a prefetch), so on a poor
     * line it waits behind what the reader asked for (`@app/data` net `PRIORITY`); a source with no order ignores it.
     */
    bytes(name: FileName, o?: {
        ahead?: boolean;
    }): Promise<Uint8Array>;
    /** (T238) Whether the file is KEPT on this device between visits (the web's release cache); absent: the source keeps
     *  nothing it can be asked about (a phone's installed set, a test). */
    stored?(name: FileName): Promise<boolean>;
}
/**
 * Open one SQLite file. `bytes` fetches the verified file (the web opens it in sql.js); an opener that reads the file
 * in place (native: expo-sqlite on the installed copy) never calls it, so nothing is read into memory.
 */
export type Opener = (name: DbName, bytes: () => Promise<Uint8Array>) => Promise<Db>;
export declare class ReleaseError extends Error {
}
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
    paint(o?: {
        sliceMs?: number;
    }): Promise<Paint>;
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
export declare function releaseLoader(m: Manifest, source: ReleaseSource, open: Opener, o?: {
    now?: () => number;
}): ReleaseLoader;
export {};
