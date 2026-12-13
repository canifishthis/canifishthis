/** (T1540, T1545) See `./pickWait.d.ts`: the web never waits for a tap to save. */
export const PICK_SAVE = {
  set(_tap: ((sid: number, at: { lat: number; lon: number } | null) => void) | null): void {},
  tap: (_sid: number, _at?: { lat: number; lon: number } | null): boolean => false,
  waiting: (): boolean => false,
};
