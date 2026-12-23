/**
 * (T1822) THE LAND AREAS' LOOK FOR THE MAP KEY, read from the generated style, so a swatch is the area as the map draws it: the layer's own
 * colour, tint and hatch, on the map's own ground, in the area's own edge.
 */
import { amount, colour } from "./chrome";
import { STYLE_META } from "./style";

export type LandKind = "park" | "indigenous" | "closed" | "permit";

export interface LandLook {
  /** the map's bare ground under the area */
  readonly ground: string;
  /** the tint, or the hatch's stripes */
  readonly colour: string;
  readonly edge: string;
  /** the tint's strength (a hatch's stripes are drawn whole) */
  readonly opacity: number;
  readonly hatch: "none" | "single" | "cross";
}

/** the layer that draws each kind; the red hatching is one meaning on three layers, drawn as no-access land is */
const LAYER = { closed: "no_access", permit: "no_access_permit" } as const;

export function landKeyColours(theme: string): Readonly<Record<LandKind, LandLook>> {
  const ground = colour(theme, "color.ui.basemap.ground");
  const hatched = (layer: string): LandLook => {
    const w = STYLE_META.patterns[layer];
    if (!w) throw new Error(`the map draws no hatch on ${layer}`);
    const c = colour(theme, w.token);
    return { ground, colour: c, edge: c, opacity: 1, hatch: w.cross ? "cross" : "single" };
  };
  const indigenous = colour(theme, "color.indigenous.fill");
  return {
    park: { ground, colour: colour(theme, "color.park.fill"), edge: colour(theme, "color.park.edge"), opacity: amount(theme, "opacity.park"), hatch: "none" },
    indigenous: { ground, colour: indigenous, edge: indigenous, opacity: amount(theme, "opacity.admin.area"), hatch: "none" },
    closed: hatched(LAYER.closed),
    permit: hatched(LAYER.permit),
  };
}
