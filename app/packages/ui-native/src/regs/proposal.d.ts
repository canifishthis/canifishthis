/**
 * (0.12.1 proposals, lane P1: T1494 T1496 T1512 T1513 T1514) THE PROPOSAL SWITCH, web only and for the owner's pictures:
 * `?p1494=a` draws option A of ticket T1494's proposal (letters a-d), and so on per ticket. No key (and every phone build):
 * null, the page as it ships today. Only the option the owner picks is built for real (AGENTS 34d); this switch and its
 * options are then removed. `.web.ts` reads the page's query once; `.native.ts` is always null.
 */
export type P1Ticket = "1494" | "1496" | "1512" | "1513" | "1514";
export type P1Look = "a" | "b" | "c" | "d";

export declare function p1Look(t: P1Ticket): P1Look | null;
