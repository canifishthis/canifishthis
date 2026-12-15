/** T215: open our copy of the synopsis with `boxes` highlighted; throws when it cannot (the caller falls back). `.native.ts` is the phone's, `.web.ts` the browser's. */
import type { SourceBox } from "@app/core";
import type { SynopsisSource } from "./synopsisSource";
import type { LoadHooks } from "./synopsisLoad";
export declare function loadSynopsis(s: SynopsisSource, fetchImpl?: typeof fetch, hooks?: Partial<LoadHooks>): Promise<Uint8Array>;
/** (T254) whether this copy is already on the device (a phone's cache file; the web: opened once this session) */
export declare function synopsisHeld(s: SynopsisSource): boolean;
export declare function openHighlighted(s: SynopsisSource, pdf: number, boxes: readonly SourceBox[], hooks?: Partial<LoadHooks>): Promise<void>;
/** (T1584) the rule book's marked copy (a phone's `cache/synopsis-open.pdf`, a whole copy of the book) deleted: when the
 *  viewer closes, and at start for one left behind. Rejects, named, when it cannot be deleted. The web holds none. */
export declare function dropMarkedCopy(): Promise<void>;
