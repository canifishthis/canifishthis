import { type Manifest } from "./pack.generated";
export type { Manifest, SynopsisAppend } from "./pack.generated";
export type FileName = string;
/** `<handles16>.<tilebuild12>` (pipeline/deliver/tiles/version.py). */
export type TileVersion = string;
export interface Held {
    tiles: TileVersion | null;
    basemap: string | null;
    assets?: string | null;
    /** (owner 2026-10-29) the sha256 of the synopsis PDF installed with the set (native): replaced only when it moves. */
    synopsis?: string | null;
    /** The release the files came from, and each file's sha256. */
    release?: string | null;
    files: Readonly<Record<FileName, string>>;
    /** Native: where the manifest this set was installed from is kept (one per set: a tile-only release shares the data
     *  folder, so the set it replaced keeps its own manifest until it is pruned). */
    manifest?: string;
    /** (T1590) Native: the set's data files are kept ONCE by content in the shared store (`release/data/<sha256>`), named by
     *  every set that holds those bytes. Absent: an older app's set (0.12.0 and before), its files in `release/<release>/`. */
    shared?: true;
}
/**
 * (T555) WHAT STAGING A RELEASE CAME TO — every outcome is a named state, so the update service never calls "nothing was
 * installed" ready. `staged`: installed (or warmed) beside the set in use. `waiting`: a set is already installed for the next
 * boot (this session's, or the one a rollback will retry). `in-use`: the target is the set already in use. `refused`: this
 * device proved the release defective and went back to the set it had. `unreadable`: this app does not read the release's
 * formats (an old app meeting a newer release: the app asks to be updated, it is not an error).
 */
export type StageOutcome = {
    kind: "staged";
    held: Held;
} | {
    kind: "waiting";
} | {
    kind: "in-use";
} | {
    kind: "refused";
    release: string | null;
} | {
    kind: "unreadable";
    reason: string;
};
export declare class ManifestError extends Error {
}
export declare function parseManifest(json: unknown): Manifest;
/** (T994 finding 13) A manifest's TEXT: a body that is not JSON (an HTML 200 page) is a `ManifestError`, as a wrong
 *  format is, never a raw `SyntaxError`. */
export declare function parseManifestText(text: string): Manifest;
export declare function loadManifest(url: string, signal?: AbortSignal, fetchImpl?: typeof fetch): Promise<Manifest>;
type Readable = {
    ok: true;
} | {
    ok: false;
    reason: string;
};
/**
 * (T403) CAN THIS APP READ THIS RELEASE? Every file the manifest names that this app's contract knows must be in a format
 * its reader takes (`PACK_FILES`, and `ALSO_READS`); and a PUBLISHED release (stamped `published`: a fixture or a local
 * build is a partial set) must name every file of the contract but the optional ones — and, on a phone (`where`), the
 * web's own. A release made for an older app fails here (measured 2026-11-05: a phone updated to 0.5.0 opened the
 * r-4e709418ebd8 it held from 0.4.0 — salmon/3, no `lines` — and its readers threw on the map and the regs page).
 * Files the contract does not know are a newer release's and are not read: they pass.
 *
 * (T810 M0) And the regulations' section versions (`regulations.versions`) are the ones this app reads: every required
 * section at its `KNOWN_VERSIONS` version, and an optional one (`OPTIONAL_VERSIONS`) absent or at its version. So a
 * mismatch is refused at install (the held set, an update), not by the regs store on every page (a final
 * `RegsStoreError`). A manifest that names no versions passes (the store still holds the water file to them); a section
 * this app knows neither way is a newer release's, and passes.
 */
export declare function readsRelease(m: Manifest, where: "web" | "phone"): Readable;
/** Whether a PHONE holds this file: not an answer slice (T256, `slice_of`) and not a web-only file (T369, `web_only`:
 *  `lines` — links are web-only). */
export declare const phoneHolds: (f: {
    slice_of?: string;
    web_only?: boolean;
}) => boolean;
/**
 * (T256) The manifest a PHONE installs from: every file but the answer slices (`slice_of`: web only — a phone holds the
 * whole core and water, and the regulations are always all of B.C. on it) and (T369) the web-only files (`web_only`).
 */
export declare function withoutSlices(m: Manifest): Manifest;
export declare function diff(held: Held, m: Manifest): {
    files: FileName[];
    tiles: boolean;
    basemap: boolean;
    assets: boolean;
    synopsis: boolean;
};
/** Does a tile version satisfy a `tiles.compatible` pattern ("<handles16>.*" or an exact id)? */
export declare function compatible(patterns: readonly string[], tiles: TileVersion): boolean;
export type Pairing = {
    ok: true;
    tiles: TileVersion;
    release: string;
} | {
    ok: false;
    reason: "tiles-incompatible" | "format" | "offline";
    keep: {
        tiles: TileVersion;
        release: string;
    } | null;
};
/**
 * Pair the manifest's data with tiles: the manifest's current tiles when it names them, else the tiles held. `m` null is
 * "the manifest could not be read" (offline, or a format this app does not know: pass the reason).
 */
export declare function pair(m: Manifest | null, held: Held, why?: "format" | "offline"): Pairing;
