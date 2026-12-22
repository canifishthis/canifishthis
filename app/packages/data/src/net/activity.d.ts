/**
 * (T254) WHAT IS DOWNLOADING NOW, for the screens' slow states: each release file on its way (waiting its turn, or
 * arriving: so many bytes of so many), and the last one that failed. A page that is waiting on a slow line says what
 * it is waiting for ("Regulations: 1.2 of 3.4 MB") rather than spinning in silence — and a part that is not there says
 * whether it is still coming or cannot come offline. A plain store: the web source writes it, `@app/ui` reads it.
 */
import type { FetchPriority } from "./policy";
export interface Download {
    readonly key: string;
    readonly priority: FetchPriority;
    /** waiting its turn in low-bandwidth mode (`gate.ts`), or arriving */
    readonly waiting: boolean;
    readonly loaded: number;
    readonly total: number | null;
    /** the try under way (1 = the first) */
    readonly attempt: number;
}
export interface NetActivity {
    queued(key: string, priority: FetchPriority, total: number | null): void;
    started(key: string): void;
    /** a download queued ahead that the reader now needs: it is the reader's now (the waiting lines count it) */
    raise(key: string, priority: FetchPriority): void;
    progress(key: string, loaded: number, total: number | null): void;
    retry(key: string, attempt: number): void;
    done(key: string): void;
    failed(key: string, why: string): void;
    snapshot(): ActivitySnapshot;
    subscribe(on: () => void): () => void;
}
export interface ActivitySnapshot {
    readonly downloads: readonly Download[];
    /** the files that failed since they were last asked for, and why */
    readonly failed: Readonly<Record<string, string>>;
}
export declare function createNetActivity(): NetActivity;
/** The bytes still to come for the downloads a screen waits on (`keys`), and their total (null: a size unknown). */
export declare function pendingOf(s: ActivitySnapshot, keys: (k: string) => boolean): {
    loaded: number;
    total: number | null;
    files: number;
    waiting: number;
};
