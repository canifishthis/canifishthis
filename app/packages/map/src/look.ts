/**
 * THE LOOK, ONE SEQUENCE FOR BOTH MAPS (N2): the view, the Conditions wash, the gauge dots' scale, each layer's own mode,
 * the view's hidden layers, the user's groups and the ground, in that order, through the adapter. `web/WebMap.tsx` runs it against
 * the live map; `nativeStyle` runs it against a copy of the style JSON the phone's engine is handed. One function, so a
 * step added for one renderer is a step the other takes too.
 *
 * A bad mode or group name is a CALLER bug. It is reported (`report`), never thrown: throwing from a render unmounts
 * the tree, and a map still showing the previous colouring is recoverable where a white screen is not.
 */
import type { MapAdapter, MapHandle } from "./contract";
import { creditDrawn, creditId, MAP_CREDITS_DRAWN } from "./credits";
import { gaugeDotColour } from "./gaugeDots";
import { resolveTheme, STYLE_META } from "./style";

export interface Look {
  view: string;
  theme: string;
  modes?: Record<string, string>;
  hide?: readonly string[];
  /** The view's own layers to draw (`shownLayers`); every other view-only layer stays hidden. */
  show?: readonly string[];
  groups?: Record<string, boolean>;
  /**
   * THE GROUND — drawn basemap or satellite (`MapAdapter.setBasemap`). Part of the look, so both maps switch it in the
   * same pass as everything else: the web map used to set it from its own effect behind `whenStyled`, and a toggle made
   * mid tile burst (`isStyleLoaded()` false, no `styledata` after) was dropped — the radio said Satellite, the map stayed
   * drawn (the one-pathway audit, 2026-10-21). Absent: left as it is.
   */
  basemap?: "map" | "satellite";
  /**
   * (T1548, owner 2026-12-13: "the corridor layer should have the same stream lines as satellite") The ground the WATER is painted
   * for, when it is not the ground drawn: "satellite" paints the streams and lakes as they are on the Satellite layer (the lines
   * opened into two edges, the fills light) over the drawn map. Absent: the water follows `basemap`.
   */
  waterGround?: "map" | "satellite";
  /** (T459) A water's Map view: every other water grey (`MapAdapter.setFocus`). Absent: left as it is. */
  focus?: boolean;
  /**
   * (T1362) A lake's Facts map: a veil over the ground (`color.veil` at `opacity.veil`, the shared wash) and every water
   * but the selected one faded (`MapAdapter.setVeil`). Absent: left as it is (no veil).
   */
  veil?: boolean;
}

/** `has`: is this layer in the style the handle writes to. */
export function applyLook(adapter: MapAdapter, h: MapHandle, has: (layerId: string) => boolean, look: Look,
                          report: (e: Error) => void): void {
  const { view, theme } = look;
  const modes = look.modes ?? {};
  const asError = (e: unknown) => (e instanceof Error ? e : new Error(String(e)));
  // (T459) first, so every layer this pass paints is painted focused (or not) once
  if (look.focus !== undefined) { try { adapter.setFocus(h, look.focus, theme); } catch (e) { report(asError(e)); } }
  if (look.veil !== undefined) { try { adapter.setVeil(h, look.veil, theme); } catch (e) { report(asError(e)); } }
  try { adapter.applyView(h, view, theme); } catch (e) { report(asError(e)); }
  // THE WASH follows the stream layer's mode: the Conditions ramp needs a quiet ground, every other mode wants the map
  // legible as a map. 0.42: enough that roads and landcover stop competing with a 1.4 px coloured line, little enough
  // that a reader can still find the town they launched from.
  // (T1362) the same sheet is the lake Facts map's veil: white (the theme's card) at `opacity.veil` over the ground, never both at once
  if (has("basemap-wash")) {
    const quiet = modes.stream === "standing" || modes.stream === "temperature";   // (T2151) coloured lines on both
    const veil = look.veil === true && !quiet;
    h.setPaint("basemap-wash", "background-opacity", quiet ? 0.42 : veil ? Number(resolveTheme(theme)["opacity.veil"]) : 0);
    if (look.veil !== undefined) h.setPaint("basemap-wash", "background-color", resolveTheme(theme)[veil ? "color.veil" : "color.outside"]);
  }
  // The gauge dots are a runtime layer, so the adapter cannot find them by id (`gaugeDotColour`). Repainted explicitly,
  // or a switch to temperature leaves the stations painted on the flow scale.
  if (has("gauge-dot")) h.setPaint("gauge-dot", "circle-color", gaugeDotColour(theme, modes.gauges, (look.waterGround ?? look.basemap) === "satellite"));
  for (const [id, mode] of Object.entries(modes)) {
    if (!has(id)) continue;
    try { adapter.setLayerMode(h, id, mode, theme); } catch (e) { report(asError(e)); }
  }
  // Every layer ANY view can hide is set each pass — not just the ones in `hide` — because leaving Conditions has to put
  // them back, and a one-way toggle is how a boundary disappears for the rest of the session.
  for (const v of STYLE_META.views)
    for (const id of v.hide ?? [])
      if (has(id)) h.setVisibility(id, !(look.hide ?? []).includes(id));
  // AND EVERY LAYER ANY VIEW ALONE DRAWS, both ways for the same reason: on only while the look names it.
  for (const v of STYLE_META.views)
    for (const id of v.show ?? [])
      if (has(id)) h.setVisibility(id, (look.show ?? []).includes(id));
  for (const [id, on] of Object.entries(look.groups ?? {})) {
    try { adapter.setGroupVisible(h, id, on); } catch (e) { report(asError(e)); }
  }
  if (look.basemap !== undefined) adapter.setBasemap(h, look.basemap, theme, undefined, look.waterGround);
  // (T235) A MODE'S OR AN OVERLAY'S CREDIT, on while the look draws its data (credits.ts): the attribution follows it
  for (const c of MAP_CREDITS_DRAWN) if (has(creditId(c))) h.setVisibility(creditId(c), creditDrawn(c, look));
}
