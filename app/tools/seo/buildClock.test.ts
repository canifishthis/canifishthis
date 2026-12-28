import { afterEach, describe, expect, it, vi } from "vitest";
import { bcNow } from "@app/core";
import { bcNoon, pinClock } from "./buildClock";

let undo: (() => void) | null = null;
afterEach(() => { undo?.(); undo = null; vi.useRealTimers(); });

describe("(T1643) one moment for a whole build", () => {
  it("is noon in B.C. on the build's day, at any hour the build starts", () => {
    for (const w of [new Date(2026, 11, 21, 23, 59), new Date(2026, 11, 22, 0, 0), new Date(2026, 6, 1, 12), new Date(2026, 0, 15, 3)])
      expect(bcNow(bcNoon(w))).toEqual(new Date(w.getFullYear(), w.getMonth(), w.getDate(), 12));
    expect(bcNoon(new Date(2026, 11, 22, 23, 59))).toBe(Date.UTC(2026, 11, 22, 19));   // UTC−7 all year
  });
  it("keeps the app's day while the real clock passes midnight", () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 22, 6, 59, 59), toFake: ["Date"] });
    undo = pinClock(bcNoon(bcNow()));
    vi.setSystemTime(Date.UTC(2026, 11, 22, 7, 0, 1));
    expect(bcNow().getDate()).toBe(21);
    undo(); undo = null;
    expect(bcNow().getDate()).toBe(22);
  });
  it("refuses a moment that is not a time", () => { expect(() => pinClock(NaN)).toThrow(/not a time/); });
});
