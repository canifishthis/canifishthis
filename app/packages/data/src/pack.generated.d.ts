export declare const MANIFEST_FORMAT = "app-manifest/2";
/** The nine regulation regions a `regs-<region>` file exists for. */
export declare const REGIONS: readonly ["1", "2", "3", "4", "5", "6", "7a", "7b", "8"];
export type Region = (typeof REGIONS)[number];
export interface PackFile {
    format: string;
    kind: "sqlite" | "bin";
    tables: Record<string, readonly string[]>;
}
export declare const PACK_FILES: Record<string, PackFile>;
/** (T403) The files a release may omit (contract OPTIONAL); every other file is in every published release. */
export declare const PACK_OPTIONAL: readonly string[];
/**
 * (T810 ticket I, trout table contract 2.1) THE OPTIONAL ANSWERS SECTIONS: per section, the `cell` columns and the tables
 * every regs-<region> file carries when the release carries the section (its version in the manifest's
 * `regulations.versions`), and none of them when it does not — all or nothing. The app's reader takes the names from
 * here; the version it was written for stays hand-typed (`OPTIONAL_VERSIONS`, core/src/regs/versions.ts).
 */
export declare const PACK_OPTIONAL_SECTION_TABLES: Record<string, {
    cell: readonly string[];
    tables: Record<string, readonly string[]>;
}>;
/** (T403) The files only the web fetches (the answer slices and contract WEB_ONLY): a phone never installs or holds one. */
export declare const PACK_WEB_ONLY: readonly string[];
/**
 * (T129) THE WEB REQUEST BUDGET: per moment of a first web visit, the release files it fetches (manifest names;
 * "manifest" is manifest.json, "mask" the tile set's bc_outside.geojson, "regs-{region}" the largest region file) and
 * the most they may weigh in bytes as sent. The release step fails over it (`build.gate_problems`); the app's
 * `tools/release-budget.test.ts` holds the live release and the pinned browser walk to it.
 */
export declare const WEB_BUDGET: Record<string, {
    files: readonly string[];
    gate: number;
}>;
/**
 * (T182) The kind handicaps (km) core's `item_near` was cut by — the towns a search row's "near X" can name. Held
 * equal to `@app/core` search.ts's own by a test: the release and the app weigh a town the same way.
 */
export declare const NEAR_HANDICAP_KM: Record<string, number>;
export declare const NEAR_HANDICAP_UNKNOWN_KM = 6;
/** Units of the columns the release transforms (the decoders read these). */
export declare const PACK_UNITS: Record<string, string>;
/** One file in the manifest (`files.<name>`): the url of its gzip form, raw and gzip bytes, the raw sha256. */
export interface ManifestFile {
    url: string;
    bytes: number;
    gz: number;
    sha256: string;
    format: string;
    section_handles: string;
    /** (T256) An ANSWER SLICE (web only): the whole file it is cut from and its region. A phone never installs one. */
    slice_of?: string;
    region?: string;
    /** (T369) A file only the web fetches (`lines`: links are web-only). A phone never installs one. */
    web_only?: boolean;
}
export interface TileRef {
    id?: string;
    url: string;
    bytes?: number;
    sha256?: string;
}
/** (T354) pipeline/deliver/release/synopsis.py `append_index`: what an incremental update of the shipped synopsis needs,
 *  so the app appends to a native copy and never reads the book. Refs are [object, generation]; the rest is PDF syntax. */
export interface SynopsisAppend {
    v: number;
    startxref: number;
    size: number;
    root: [number, number];
    info: [number, number] | null;
    id: [string, string] | null;
    /** per page: its ref, its /Annots array's ref, the refs already in that array (PDF syntax, no brackets) */
    page: [number, number, number, number, string][];
}
/** The sources a release dates (`sources`, pipeline/deliver/release/manifest.py SOURCE_KEYS), in the app's order. */
export declare const SOURCE_KEYS: readonly ["synopsis", "dfo", "fwa", "basemap", "hydat"];
export type SourceKey = (typeof SOURCE_KEYS)[number];
/** One source's last update, read from the pipeline's inputs: an ISO day, or null where they record none. */
export interface SourceFact {
    date: string | null;
    title?: string;
}
export interface Manifest {
    format: typeof MANIFEST_FORMAT;
    data_release: string;
    tiles: {
        compatible: string[];
        current: TileRef | null;
        assets: (TileRef & {
            files_sha256?: string;
            pin?: string;
            /** (T919 c) the folder as ONE file (a ustar tar in a zlib stream, not gzip: assets.json + every
             *  file); absent on a release built before it, whose folder is fetched file by file. `unpacked`: the
             *  bytes its members take on disk once unpacked (the room an install needs beside the pack) */
            pack?: TileRef & {
                unpacked?: number;
            };
        }) | null;
        mask: TileRef | null;
        /** (T1447) the patches that rebuild `current` from a recent tile version a phone may hold
         *  (pipeline/deliver/tiles/patch.py); absent: a full download only */
        patches?: (TileRef & {
            from: string;
            bytes: number;
            sha256: string;
        })[];
    };
    basemap: TileRef | null;
    /** (T215) OUR copy of the synopsis PDF (url relative to the release root, raw bytes); absent on a release built before it.
     *  (T354) `append`: the page index the in-place highlight append needs (absent before it: the book opens the old way). */
    synopsis?: (TileRef & {
        append?: SynopsisAppend | null;
    }) | null;
    files: Record<string, ManifestFile>;
    regulations: {
        valid_until: string | null;
        versions: Record<string, number> | null;
    };
    /** Absent on a release built before it (or a fixture release): every source then reads as not recorded. */
    sources?: Partial<Record<SourceKey, SourceFact>>;
    /** (T251) The oldest app version (semver) that may apply this release; absent: any. An older app keeps the data it has
     *  and says "Update the app to get new regulations" (`@app/core` `releaseAllowed`). */
    minAppVersion?: string | null;
    /** (T251) The ISO day this release was PUBLISHED (stamped by the publish step, never by the deterministic build): the
     *  regs page's "Regulations as of <date>". Absent on an older release: the newest input date stands in. */
    published?: string | null;
    /** (T1030) How many waters' rules differ from the release this one replaces (a water added or gone counts; wording
     *  alone does not): the inbox's "N waters changed". ABSENT when the build could not count (the first release with a
     *  per-water digest list, or no previous one): nothing is said, never 0 (pipeline/deliver/release/water_digests.py). */
    changed_waters?: number;
    /** (T1030) The release `changed_waters` was counted against (present with it). The inbox says the count only when this
     *  is the release the device held before: a device that skipped a release, or held another, is told nothing of it. */
    changed_waters_from?: string;
}
