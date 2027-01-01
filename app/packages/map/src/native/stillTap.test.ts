/** (T716) a still tap's lift, and the touches that are none. */
import { describe, expect, it } from "vitest";
import { DOUBLE_TAP_MS, STILL_TAP_MS, stillTap } from "./stillTap";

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
  it("many: from a second finger down until one goes down alone, lifts and cancels included", () => {
    const t = stillTap();
    t.down(100, 200, 1000, 1);
    expect(t.many()).toBe(false);
    t.down(180, 200, 1020, 2);
    t.up(180, 200, 1080, 1);
    t.up(100, 200, 1090, 0);
    expect(t.many()).toBe(true);
    t.down(180, 200, 2000, 2);           // both heard at once, as an iPhone may say them
    t.cancel();
    expect(t.many()).toBe(true);
    t.down(100, 200, 3000, 1);
    expect(t.many()).toBe(false);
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
