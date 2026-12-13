/** (T1540, T1545) See `./pickWait.d.ts`. */
type Taker = (sid: number, at: { lat: number; lon: number } | null) => void;
let taker: Taker | null = null;

export const PICK_SAVE = {
  set(tap: Taker | null): void { taker = tap; },
  tap(sid: number, at: { lat: number; lon: number } | null = null): boolean { if (!taker) return false; taker(sid, at); return true; },
  waiting: (): boolean => taker !== null,
};
