/**
 * (T1540, T1545; owner 2026-12-13 "for downloading a corridor we go into layer click pick on map then click a stream it then
 * should open the download menu") THE MAP'S WAIT FOR A TAP: while "Pick a water on the map" waits, a tap on the browse map or a
 * water's Map tab is found by the SAME hit-test as a plain tap (the map's own feature press: named or not), then handed here
 * instead of opening a card. `.native.ts` is a phone's; `.web.ts` never waits: no corridors on the web (owner 2026-12-05),
 * by file (AGENTS 34a).
 */
export declare const PICK_SAVE: {
  /** the tap's taker while the map waits; null: not waiting */
  set(tap: ((sid: number, at: { lat: number; lon: number } | null) => void) | null): void;
  /** a tap on a map's section: true when the map was waiting and the tap was taken (nothing opens) */
  tap(sid: number, at?: { lat: number; lon: number } | null): boolean;
  /** whether the map waits (a tap's start opens nothing) */
  waiting(): boolean;
};
