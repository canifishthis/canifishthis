/**
 * `@app/data/regs/place` — (T369, owner 2026-11-03) A PLACE ON A STREAM: the reads of the release's `lines` file
 * (`line.ts`), what a link's place is made from and resolved by — and (T386, owner 2026-11-04) how an open unnamed
 * reach is carried across a data update on a phone (`@app/ui` `carryRoute`): `lines` is phone-held too now.
 *
 * Opened lazily: the file is fetched the first time a place is made or resolved, never on a page's way in.
 */
import type { Db } from "../sql/db";
import type { ReleaseLoader } from "../release/loader";
import { type SectionLine } from "./line";
export * from "./line";
export interface LineReads {
    /**
     * Whether this release carries the `lines` file: the stream key and measure span of every stream section. A release
     * cut before it: false (no place). Opens (fetches) the file.
     */
    hasLines(): Promise<boolean>;
    /** A stream section's line; null: a lake's handle, or no `lines`. */
    sectionLine(handle: number): Promise<SectionLine | null>;
    /** The section whose span holds measure `m` of stream `blk`; null: none in this release (or no `lines`). */
    sectionAt(blk: number, m: number): Promise<number | null>;
}
/** The line reads over `open` (the `lines` file; null: the release has none). Each read is made once; a failure is not
 *  kept (the next ask tries again). */
export declare function makeLineReads(open: () => Promise<Db | null>): LineReads;
/** The line reads of `loader`'s release: its `lines` file, held to the manifest's format and handles by the loader. */
export declare function openLineReads(loader: Pick<ReleaseLoader, "manifest" | "db">): LineReads;
