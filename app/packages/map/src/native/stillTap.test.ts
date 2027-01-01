/** (T716) a still tap's lift, and the touches that are none. */
import { describe, expect, it } from "vitest";
import { CLICK_DP, CLICK_MS, DOUBLE_TAP_MS, STILL_TAP_MS, stillTap } from "./stillTap";

describe("stillTap", () => {
  it("one finger down and up in place: the point it went down at", () => {
    const t = stillTap();
    t.down(100, 200, 1000, 1);
    expect(t.up(103, 201, 1080, 0)).toEqual({ x: 100, y: 200 });
  });
  it("a drag, a long press, a cancelled touch: none", () => {
    const t = stillTap();
    t.down(100, 200, 1000, 1);
    expect(t.up(130, 200, 1080, 0)).toBeNull();
    t.down(100, 200, 5000, 1);
    expect(t.up(100, 200, 5000 + STILL_TAP_MS, 0)).toBeNull();
    t.down(100, 200, 9000, 1);
    t.cancel();
    expect(t.up(100, 200, 9050, 0)).toBeNull();
  });
  it("a pinch or a two-finger tap: none, whichever finger lifts first", () => {
    const t = stillTap();
    t.down(100, 200, 1000, 1);
    t.down(180, 200, 1020, 2);
    expect([t.up(180, 200, 1080, 1), t.up(100, 200, 1090, 0)]).toEqual([null, null]);
  });
  it("isClick: none from a second finger down until one goes down alone, lifts and cancels included", () => {
    const t = stillTap();
    t.down(100, 200, 1000, 1);
    expect(t.isClick(100, 200)).toBe(true);
    t.down(180, 200, 1020, 2);
    t.up(180, 200, 1080, 1);
    t.up(100, 200, 1090, 0);
    expect(t.isClick(100, 200)).toBe(false);
    t.down(180, 200, 2000, 2);           // both heard at once, as an iPhone may say them
    t.cancel();
    expect(t.isClick(180, 200)).toBe(false);
    t.down(100, 200, 3000, 1);
    expect(t.isClick(100, 200)).toBe(true);
  });
  it("isClick: none under a finger that was never heard (an iPhone's second); a drifted tap and one clicked after the next went down are", () => {
    const t = stillTap();
    expect(t.isClick(258, 342)).toBe(true);              // no finger heard at all: the SDK's word
    t.down(137, 464, 1000, 1);                           // the simulator's two fingers, the second 40 ms later
    t.up(137, 464, 1050, 0);
    expect([t.isClick(258, 342), t.isClick(137, 464)]).toEqual([false, true]);
    t.down(300, 100, 1200, 1);
    expect([t.isClick(137, 464), t.isClick(300, 100)]).toEqual([true, true]);
    t.down(50, 50, 1050 + CLICK_MS + 1, 1);
    expect([t.isClick(137, 464), t.isClick(50, 50 + CLICK_DP), t.isClick(50, 51 + CLICK_DP)]).toEqual([false, true, false]);
    t.up(90, 50, 2150, 0);
    expect(t.isClick(50 + CLICK_DP + 1, 50)).toBe(true);  // near where it lifted
  });
  it("a double tap: only its first; a tap later or elsewhere is one again", () => {
    const t = stillTap();
    const tap = (x: number, at: number) => { t.down(x, 200, at, 1); return t.up(x, 200, at + 50, 0); };
    expect(tap(100, 1000)).not.toBeNull();
    expect(tap(104, 1150)).toBeNull();
    expect(tap(100, 1150 + 50 + DOUBLE_TAP_MS + 1)).not.toBeNull();
    expect(tap(300, 1700)).not.toBeNull();
  });
});
