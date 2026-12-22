/** The regs store's refusal (T03), shared by the store (store.ts) and its reads (reads.ts). */
import type { Cell } from "../sql/db";
export type RefusalWhy = "format" | "codec" | "version" | "digest" | "missing" | "damaged";
/** A release this app will not read, or a read that found it damaged. The UI says "Regulations unavailable". */
export declare class RegsStoreError extends Error {
    readonly why: RefusalWhy;
    name: string;
    constructor(why: RefusalWhy, message: string);
}
/** A blob cell as bytes: Uint8Array as is; an ArrayBuffer wrapped; any other value is a damaged store. */
export declare function asBytes(c: Cell): Uint8Array;
