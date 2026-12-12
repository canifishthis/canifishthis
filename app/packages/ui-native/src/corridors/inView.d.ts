/**
 * (T1540 proposal, branch proposal/0121-t1540: never merged) The waters in view and "pick a water on the map". `.native.ts` is a
 * phone's; `.web.ts` holds nothing: no corridors on the web (owner 2026-12-05), by file (AGENTS 34a).
 */
export type InViewMap = "browse" | "water";
export declare const IN_VIEW: {
  note(map: InViewMap, sids: readonly number[]): void;
  get(map: InViewMap): readonly number[];
  subscribe(f: () => void): () => void;
};
export declare const PICK_SAVE: {
  set(tap: ((sid: number) => void) | null): void;
  tap(sid: number): boolean;
  waiting(): boolean;
};
