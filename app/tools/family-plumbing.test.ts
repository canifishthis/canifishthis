/**
 * (T1189) THE SHELL HANDS THE WATER SCREEN THE MAP'S COLOURING AS `family`: the card's Rules tab leads with the family the map shows
 * (`col.regsLayer`, the foot's Trout & char | Salmon). Read from the source: the host is a thin line of props, and a render of the
 * whole shell for one prop would be the slower way to the same pin.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("(T1189) WaterModeHost passes the map's family to the card", () => {
  it("WaterScreen gets family={col.regsLayer}", () => {
    const src = readFileSync("packages/ui-native/src/shell/WaterModeHost.tsx", "utf8");   // vitest runs from app/
    expect(src).toMatch(/<WaterScreen[^]*family=\{col\.regsLayer\}/);
  });
});
