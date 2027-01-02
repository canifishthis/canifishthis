/** (T1822) The key's land swatches wear what the map's own layers wear: the same colours, tints and hatches. */
import { describe, expect, it } from "vitest";
import { landKeyColours, privateLandKeyColours } from "./land-colours";
import { amount, colour } from "./chrome";
import { STYLE_META } from "./style";

describe("the land swatches of the map key", () => {
  it.each(["light", "dark", "cvd"])("are the map's own (%s)", (theme) => {
    const look = landKeyColours(theme);
    for (const [layer, kind] of [["no_access", "closed"], ["eco_reserve", "closed"], ["park_closed", "closed"], ["no_access_permit", "permit"]] as const) {
      expect(look[kind].colour).toBe(colour(theme, STYLE_META.patterns[layer]!.token));
    }
    expect(look.closed.hatch === "double").toBe(STYLE_META.patterns.no_access!.cross);
    expect(look.permit.hatch === "double").toBe(STYLE_META.patterns.no_access_permit!.cross);
    expect(look.park.opacity).toBe(amount(theme, STYLE_META.opacities.park!));
    expect(look.indigenous.opacity).toBe(amount(theme, STYLE_META.opacities.indigenous_land!));
  });
  it.each(["light", "dark", "cvd"])("(T2211) private land is the map's own tint and its thin lot lines (%s)", (theme) => {
    const look = privateLandKeyColours(theme);
    expect(look).toMatchObject({ colour: colour(theme, "color.parcel.private"), opacity: amount(theme, STYLE_META.opacities.parcel_private!) });
    expect(look.line.opacity).toBe(amount(theme, STYLE_META.edgeOpacities!.parcel_private__edge!));
  });
});
