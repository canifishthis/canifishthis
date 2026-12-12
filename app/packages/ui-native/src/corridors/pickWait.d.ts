/**
 * (T1540, owner 2026-12-12 "B: pick on the map") THE MAP'S WAIT FOR A TAP: while "Pick a water on the map" waits, a tap on the
 * browse map or a water's Map tab is handed here instead of opening anything. `.native.ts` is a phone's; `.web.ts` never waits:
 * no corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
export declare const PICK_SAVE: {
  /** the tap's taker while the map waits; null: not waiting */
  set(tap: ((sid: number) => void) | null): void;
  /** a tap on a map's section: true when the map was waiting and the tap was taken */
  tap(sid: number): boolean;
  /** whether the map waits (a tap's start opens nothing) */
  waiting(): boolean;
};
