import type { Cell, Row } from "../sql/db";
import type { StoredRule } from "./reads";
/** Rules decoded per turn of the JS thread, and the turn (a macrotask: the screen draws between). */
export declare const RULES_SLICE = 250;
export declare const turnOf: () => Promise<void>;
/** What decoding reads off the store: a table's `val` (inflate + parse) and its preset dictionary. */
export interface RulesBase {
    val<T = unknown>(table: string, blob: Cell): T;
    dict?(table: string): Uint8Array | null;
}
/** Row `i` is rule `i` and has its display row, or the store is damaged. */
export declare function checkRuleRow(r: Row, i: number): void;
/** Inflate and parse every rule on this thread, a slice per turn. */
export declare function decodeRulesHere(rs: readonly Row[], base: RulesBase): Promise<ReadonlyMap<number, StoredRule>>;
/**
 * (T1365, report 28bea43655db815f: "the rules worker failed: no message") WHAT A WORKER'S `error` EVENT SAYS: the message, and where
 * it came from (the script, line and column) or, when the browser says none of that, that it said none: a worker script that could not
 * start (a blocked `blob:` worker, a content policy, an extension) fires an event with every field empty, and that fact is the cause
 * worth reading. The fallback to this thread is unchanged.
 */
export declare function workerFailure(e: Pick<ErrorEvent, "message" | "filename" | "lineno" | "colno">): string;
