/**
 * (T1545) A TIMING MARK for the pick -> card -> offer -> window path, test bed only (on with `EXPO_PUBLIC_PAN_PROBE=1` like the
 * open probe; otherwise a no-op): one `[t1545] <epoch ms> <tag>` line in the JS log, which `t1545-pick` reads. `.web.ts` marks
 * nothing: no corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
export declare function pickMark(tag: string): void;
