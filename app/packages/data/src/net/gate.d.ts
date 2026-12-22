/**
 * (T254) THE ORDER ON A POOR LINE: in low-bandwidth mode a download waits until everything before it in the order
 * (`policy.ts` PRIORITY: the answer, then the extras, then what is fetched ahead) has finished — so the tapped water's
 * regulations are not sharing one bar with its salmon slice and a neighbour region's prefetch.
 *
 * (T1266 A, owner 2026-12-07: "A: tap first") IN EVERY MODE an extra or an ahead download waits for the answers: while
 * any answer download is running or waiting (a tap's files, and the sql.js engine's wasm its open needs, key
 * `ENGINE_WASM_KEY`), nothing unasked starts. Off low mode the rest (extras beside ahead) still start at once. An
 * answer's own bytes are done in under a second on a good line, so a good line loses nothing; on a slow one the card no
 * longer shares its bar with the Salmon colouring's files (9.7 s -> 4.8 s without them, tickets/T1266).
 *
 * KEYED: one download per key (a file name). Asking again for a key already waiting joins it, and RAISES it to the
 * asker's priority — a file the prefetch queued that the reader now taps for jumps the queue. A download already under
 * way is never stopped (its bytes are the tap's too).
 *
 * `ahead` downloads also run one at a time in low mode. Nothing here times out: the download itself does (`fetch.ts`).
 */
import type { FetchPriority } from "./policy";
export interface FetchGate {
    run<T>(key: string, priority: FetchPriority, work: () => Promise<T>): Promise<T>;
    /** The mode may have changed: let through what now may go. */
    changed(): void;
    /** What is waiting and what is running, by key (for the tests and the Updates log). */
    state(): {
        running: readonly {
            key: string;
            priority: FetchPriority;
        }[];
        waiting: readonly {
            key: string;
            priority: FetchPriority;
        }[];
    };
}
/** (T1266 A) the gate key of the sql.js engine's wasm: an answer, as the tap's open waits on it */
export declare const ENGINE_WASM_KEY = "sql-wasm";
export declare function createFetchGate(o: {
    low: () => boolean;
}): FetchGate;
