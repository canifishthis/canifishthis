/**
 * (T1564, owner 2026-12-14 pick D) THE SATELLITE DOWNLOAD BUTTON STANDS UNDER LAYERS, in the map's right column, so the credits
 * "i" keeps the bottom-right corner alone: the rail's boxes and the "i"'s 44 px press box never meet.
 */
import { describe, expect, it } from "vitest";
import { MAP_GEOMETRY, footRow } from "@app/map";
import { railBoxes } from "./MapRail";

describe("the download button under Layers (T1564)", () => {
  it("stands under the Layers card, one cornerGap below it, 44 px tall", () => {
    // Layers alone: a card 8 from the top, 44 + its two 1 px frame lines tall; then the gap; then the 44 px button
    expect(MAP_GEOMETRY.cornerGap).toBe(8);
    expect(railBoxes(0, 1)).toEqual({ cards: { top: 8, bottom: 54 }, below: { top: 62, bottom: 106 } });
    // under the bar (insetTop 40) and with the locate button too (two buttons, one hairline between): the same rule, moved down
    expect(railBoxes(40, 2)).toEqual({ cards: { top: 48, bottom: 48 + 2 + 88 + 1 }, below: { top: 48 + 91 + 8, bottom: 48 + 91 + 8 + 44 } });
  });

  it("does not meet the credits \"i\" press box at the foot, on the shortest water map", () => {
    const row = footRow(0, true, { width: 360 });
    // the "i" is a 44 px press box on the row's badge line, the row's bottom up
    const iFoot = row.badgeBottom + 0;   // (-0 + 0: the row's mid line is the half pixel under the badge's)
    expect(iFoot).toBe(0);
    const iTop = iFoot + MAP_GEOMETRY.target;
    expect(iTop).toBe(44);
    for (const mapHeight of [240, 300, 400]) {
      // the foot of the stack (locate included, the tallest) is above the "i"'s top edge (dp from the map's top)
      expect(railBoxes(0, 2).below.bottom).toBeLessThan(mapHeight - iTop);
    }
  });
});
