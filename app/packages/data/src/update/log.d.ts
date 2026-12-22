/**
 * (T251) THE UPDATES LOG'S RING BUFFER: the last `cap` update events (`@app/core` `UpdateEvent`), kept on the device
 * (`openUpdateLogStore`) so a tester can reopen the app and still read what happened. Development and staging builds
 * only — App.tsx makes none in a production build. A write that fails costs the history, never a check.
 */
import { type UpdateEvent } from "@app/core";
export interface UpdateLog {
    append(e: UpdateEvent): void;
    /** oldest first */
    events(): readonly UpdateEvent[];
    clear(): void;
    subscribe(on: () => void): () => void;
}
export declare function createUpdateLog(o?: {
    store?: {
        read(): string | null;
        write(text: string): void;
    };
    cap?: number;
}): UpdateLog;
/**
 * (T251) A fetch that says which app asked: `headers` (`@app/core` `versionHeaders`) added to every request it makes,
 * the request's own headers kept (an If-None-Match, a Range).
 */
export declare function versionedFetch(inner: typeof fetch, headers: Record<string, string>): typeof fetch;
