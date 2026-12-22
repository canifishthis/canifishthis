/**
 * (T1016) A 404 ON A RELEASE FILE: IS IT A SET THE POINTER NO LONGER NAMES? Platform-free (the fetch is handed in).
 *
 * Every file of a release lives under the release root (`<origin>/release/`): its data files (`r-<id>/…`), its tile
 * folder (`tiles/<id>/…`: the atlas, the outside mask, the map assets — sprites and glyphs — and their pack), the basemap
 * (`basemap/<id>/…`) and the rule book. The files are immutable: a path is never served with other bytes, and production
 * keeps only the live release and the previous one. So a 404 on a path is one of three things, asked of the LIVE pointer
 * (`release/manifest.json`, read fresh, never from a cache):
 *
 *   live       the live manifest names this path (or the folder it is in): the file is missing from the release the
 *              server serves now — a DEFECT, reported as it is (W46: never quieted)
 *   previous   (T1064) the live pointer does not name it but the previous pointer (`manifest.previous.json`, the release
 *              production keeps for a rollback) does: a file the server promised to keep is gone — a pruned-too-early
 *              DEFECT, reported as it is; without this a page opened on the previous release would read as "replaced"
 *   replaced   the manifest this page opened names it and the live one does not: the page is older than what is served
 *              (a KNOWN state: said to the reader with one action, reported as `expected`)
 *   not-ours   neither names it, or it is not under the release root: reported as it is
 *
 * A pointer that cannot be read leaves the 404 unexplained: the probe throws, and the caller reports the 404 as it is.
 */
import type { Manifest } from "../manifest";
export type ReplacedVerdict = "live" | "previous" | "replaced" | "not-ours";
type Named = Pick<Manifest, "data_release" | "files" | "tiles" | "basemap"> & {
    synopsis?: {
        url?: string;
    } | null;
};
/** The path of `url` under the release root `base` (no query, no fragment), or null when it is not under it. */
export declare function releasePath(url: string, base: string): string | null;
/**
 * Which of the three a 404 on `url` is, given every manifest this page has opened (`opened`: a read made on a set the
 * page has since replaced by an apply is judged against that set, T1016 review) and the live one (see the head).
 */
export declare function replacedVerdict(url: string, base: string, opened: readonly Named[], live: Named, previous?: Named | null): ReplacedVerdict;
/** (T1016 review) How long the pointer read may take: past it the read is aborted, and the 404 is reported as it is. */
export declare const POINTER_MS = 10000;
export interface ReplacedProbe {
    /** The verdict on a 404 for `url`, the release the live pointer names and the opened release that names `url` (null:
     *  none). Throws when the pointer cannot be read (an abort after `POINTER_MS` included). */
    (url: string): Promise<{
        verdict: ReplacedVerdict;
        live: string;
        opened: string | null;
    }>;
    /** Is `url` under the release root at all (asked at once: a 404 elsewhere — a feed's — is not this probe's)? */
    covers(url: string): boolean;
}
/**
 * The probe over the live pointer. `opened()`: every manifest this page has opened, the one in use last (none yet:
 * every 404 is `not-ours`). A 404 not under the release root is answered without a request. One pointer read at a time
 * is shared by every 404 that asks meanwhile (a page whose slices are gone asks for several at once); it is aborted
 * after `timeoutMs` (a stalled read would hold every report waiting on it), so the next 404 reads afresh.
 */
export declare function createReplacedProbe(o: {
    manifestUrl: string;
    releaseBase: string;
    opened: () => readonly Named[];
    fetch?: typeof fetch;
    timeoutMs?: number;
}): ReplacedProbe;
export {};
