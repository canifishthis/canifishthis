/**
 * (AGENTS 34d, 0.12.1 proposal lane P3) THE PROPOSAL SWITCH: the web dev build only. `?p=t1489:b,t1509:c` picks option b of
 * ticket T1489 and option c of T1509, read once at start; a build with no such key (the phone, a shipped page) gets null
 * and draws today's screen. The proposal branch is never merged: the owner's pick is built as the only path.
 * `?fs=1.3` draws every Text 1.3 times larger, the pictures' stand-in for the OS "largest text" (null: today's).
 */
export declare function proposal(ticket: string): string | null;
export declare const devFontScale: number | null;
