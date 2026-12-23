/**
 * (T1822) THE LAND AREAS' LOOK FOR THE MAP KEY, from the same tokens as the layers (`land-colours.test.ts` holds the two equal), so a swatch is the area as the map draws it: the layer's own
 * colour, tint and hatch, on the map's own ground, in the area's own edge.
 */
import { amount, colour } from "./chrome";

export type LandKind = "park" | "indigenous" | "closed" | "permit";

export interface LandLook {
  /** the map's bare ground under the area */
  readonly ground: string;
  /** the tint, or the hatch's stripes */
  readonly colour: string;
  readonly edge: string;
  /** the tint's strength (a hatch's stripes are drawn whole) */
  readonly opacity: number;
  readonly hatch: "none" | "single" | "both ways";
}

export function landKeyColours(theme: string): Readonly<Record<LandKind, LandLook>> {
  const ground = colour(theme, "color.ui.basemap.ground");
  const tint = (fill: string, edge: string, strength: string): LandLook =>
    ({ ground, colour: colour(theme, fill), edge: colour(theme, edge), opacity: amount(theme, strength), hatch: "none" });
  const hatched = (token: string, hatch: "single" | "both ways"): LandLook =>
    ({ ground, colour: colour(theme, token), edge: colour(theme, token), opacity: 1, hatch });
  return {
    park: tint("color.park.fill", "color.park.edge", "opacity.park"),
    indigenous: tint("color.indigenous.fill", "color.indigenous.fill", "opacity.admin.area"),
    // the red hatching is one meaning on three layers (`no_access`, `eco_reserve`, `park_closed`), drawn as no-access land is
    closed: hatched("color.status.closed", "both ways"),
    permit: hatched("color.status.restricted", "single"),
  };
}
