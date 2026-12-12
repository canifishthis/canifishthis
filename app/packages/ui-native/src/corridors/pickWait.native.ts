/** (T1540) See `./pickWait.d.ts`. */
let taker: ((sid: number) => void) | null = null;

export const PICK_SAVE = {
  set(tap: ((sid: number) => void) | null): void { taker = tap; },
  tap(sid: number): boolean { if (!taker) return false; taker(sid); return true; },
  waiting: (): boolean => taker !== null,
};
