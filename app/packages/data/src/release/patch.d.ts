import type { PartFs } from "./install";
export declare class PatchError extends Error {
}
/** What applying needs of a file system: bounded reads of the old archive and the patch, a `.part` it can grow. */
export type PatchFs = Pick<PartFs, "size" | "append" | "rename" | "remove" | "hash"> & {
    readAt(path: string, offset: number, length: number): Promise<Uint8Array>;
};
/** Rebuild `out` from the archive at `old` and the patch at `patch`, held to `want` (`applyPatch`). */
export type Rebuild = (old: string, patch: string, out: string, want: {
    bytes: number;
    sha256: string;
}) => Promise<void>;
/**
 * Write the archive the patch at `patch` rebuilds from the archive at `old` into `<out>.part`, check it against `want`
 * (its bytes and sha256: the manifest's `tiles.current`), then rename it onto `out`. Throws `PatchError` on anything else,
 * with the `.part` removed.
 */
export declare function applyPatch(fs: PatchFs, old: string, patch: string, out: string, want: {
    bytes: number;
    sha256: string;
}): Promise<void>;
/** The phone's `Rebuild` over its file system. */
export declare const patchRebuild: (fs: PatchFs) => Rebuild;
