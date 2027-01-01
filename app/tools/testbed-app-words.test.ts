/**
 * (T542) Two suites judged the app by words it no longer says: `gestures` by MapLibre's spoken label, `modal-back` by a "Back" that
 * reads "Back to More" since T897. Their own readers, on a screen as the app draws it now; no emulator.
 */
import { describe, expect, it } from "vitest";
import { MENU_WORDS, menuBackTo } from "@app/core";
// @ts-expect-error plain .mjs, no types
import { waterMapBox } from "./testbed/scenarios/gestures.mjs";
// @ts-expect-error plain .mjs, no types
import { menuPageUp } from "./testbed/scenarios-ios/modal-back.mjs";

const node = (id: string, x0: number, y0: number, x1: number, y1: number) => ({ id, cls: "", text: "", desc: "", box: { x0, y0, x1, y1 } });

describe("the test bed reads the app's screens as they are now", () => {
  it("gestures: the water's map is what stands over its bar", () => {
    const view = node("water-map", 0, 300, 1080, 2300), bar = node("water-map-bar", 0, 1700, 1080, 2300);
    expect(waterMapBox([view, bar])).toEqual({ x: 0, y: 300, w: 1080, h: 1400 });
    expect(waterMapBox([view])).toBeNull();
    for (const cover of ["water-map-cover", "water-map-waiting"]) expect(waterMapBox([view, node(cover, 0, 300, 1080, 1700), bar])).toBeNull();
    expect(waterMapBox([bar])).toBeNull();
    expect(waterMapBox([view, node("water-map-bar", 0, 300, 1080, 2300)])).toBeNull();   // no room for a map over it
  });

  it("modal-back: a page opened from More is up by its title and its way back; the More tab's own list is not", () => {
    for (const k of ["about", "help"] as const) {
      const title = MENU_WORDS.items[k].label;
      expect(menuPageUp([menuBackTo(MENU_WORDS.title), title], title)).toBe(true);
      expect(menuPageUp([MENU_WORDS.title, title], title)).toBe(false);
    }
  });
});
