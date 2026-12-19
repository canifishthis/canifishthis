import { describe, expect, it } from "vitest";
import { notWholeBecause } from "./wholeWhy";
import { NativeLookTracker } from "./lookTracker";

const ok = { styled: true, rendered: true, unlit: false, moving: false, lookWaiting: false, labelsHeld: false };

describe("(T1629) a full render is whole only when the look it was handed is drawn too", () => {
  it("whole when nothing waits", () => { expect(notWholeBecause(ok)).toBeNull(); });
  it("not whole while the caller's new style has had no full frame (an old frame at the new camera is not the restore)", () => {
    const looks = new NativeLookTracker();
    looks.handedStyle("k", "sig-facts");              // first style
    looks.styleLoaded(); looks.fullFrame();
    looks.handedStyle("k", "sig-regs");               // the restore's look handed
    expect(notWholeBecause({ ...ok, lookWaiting: looks.waiting() })).toBe("look");
    expect(looks.fullFrame()).toBeNull();             // a full frame of the old style, before the load
    expect(notWholeBecause({ ...ok, lookWaiting: looks.waiting() })).toBe("look");
    looks.styleLoaded();
    looks.fullFrame();                                // the new style's frame
    expect(notWholeBecause({ ...ok, lookWaiting: looks.waiting() })).toBeNull();
  });
  it("the other reasons keep their order", () => {
    expect(notWholeBecause({ ...ok, styled: false })).toBe("unstyled");
    expect(notWholeBecause({ ...ok, unlit: true, moving: true })).toBe("unlit");
    expect(notWholeBecause({ ...ok, moving: true, labelsHeld: true })).toBe("moving");
    expect(notWholeBecause({ ...ok, labelsHeld: true })).toBe("labels");
  });
});
