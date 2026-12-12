/** (T1540) See `./pickWait.d.ts`: the web never waits for a tap to save. */
export const PICK_SAVE = {
  set(_tap: ((sid: number) => void) | null): void {},
  tap: (_sid: number): boolean => false,
  waiting: (): boolean => false,
};
