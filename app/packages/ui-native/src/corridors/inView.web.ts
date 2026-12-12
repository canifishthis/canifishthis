/** (T1540 proposal) See `./inView.d.ts`: the web has no corridors; nothing is noted and no tap is waited for. */
const NONE: readonly number[] = [];
export const IN_VIEW = {
  note(_map: string, _sids: readonly number[]): void {},
  get: (_map: string): readonly number[] => NONE,
  subscribe(_f: () => void): () => void { return () => {}; },
};
export const PICK_SAVE = {
  set(_tap: ((sid: number) => void) | null): void {},
  tap: (_sid: number): boolean => false,
  waiting: (): boolean => false,
};
