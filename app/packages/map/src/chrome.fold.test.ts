/** (T1536 A) a small map's Key button over its corner credits row. (T1542 dropped the folded mark's satellite tone: the "i" is on a card.) */
import { describe, expect, it } from "vitest";
import { footRow, MAPBOX_LOGO, smallKeyBottom } from "./chrome";
import { GEOMETRY } from "./geometry";

describe("(T1536 A, owner 2026-12-11 \"move the Mapbox logo clear of the Key button\") a small map's Key button", () => {
  it("stands over the corner credits row: its bottom is above the logo's top, the same on both engines", () => {
    const row = footRow(0, true, { corner: true });
    expect(smallKeyBottom()).toBeGreaterThan(row.logo.bottom + MAPBOX_LOGO.height);
    expect(smallKeyBottom()).toBe(Math.round(footRow(0, false, { corner: true }).foot + MAPBOX_LOGO.height + GEOMETRY.gap));
  });
});
