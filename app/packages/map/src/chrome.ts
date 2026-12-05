/**
 * Reading the app's chrome out of the one palette.
 *
 * The token set (`style/tokens.json` + `style/themes/*`) holds every colour the app has: the
 * map's paint AND the phone's surfaces (`color.ui.*`). This file is how both sides read it
 * without either typing a value — `palette` in @app/ui-native and MapLibre's own controls
 * below are built from here.
 */
import { resolveTheme } from "./style";
import type { MapChrome } from "./map-props";

/** One colour token's value in a theme. Throws rather than letting a gap fall back. */
export function colour(theme: string, token: string): string {
  const v = resolveTheme(theme)[token];
  if (typeof v !== "string") throw new Error(`theme "${theme}" has no colour ${token}`);
  return v;
}

/** One number token's value in a theme. */
export function amount(theme: string, token: string): number {
  const v = resolveTheme(theme)[token];
  if (typeof v !== "number") throw new Error(`theme "${theme}" has no number ${token}`);
  return v;
}

/**
 * A token colour at an opacity token's alpha, as CSS `rgba()`.
 *
 * Translucency is a token of its own (`opacity.ui.*`) rather than a colour with the alpha
 * baked in, so the slab under a box and the scrim behind a sheet are visibly the same dark,
 * just thinner — and retuning one darkness is one edit.
 */
export function translucent(theme: string, colourToken: string, opacityToken: string): string {
  const h = colour(theme, colourToken).replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${amount(theme, opacityToken)})`;
}

/** Is this theme's card dark? Decides whether MapLibre's baked-in glyphs need inverting. */
const darkGround = (theme: string) => {
  const h = colour(theme, "color.ui.card").replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 128;
};

/**
 * The colours MapLibre's own controls wear, from the theme's chrome tokens — so the zoom
 * stack and the scale bar cannot be on a different theme from the app around them, which
 * they were while `controls.css` carried light-theme fallbacks.
 */
export function mapChrome(theme: string): MapChrome {
  return {
    ink: colour(theme, "color.ui.ink"),
    card: colour(theme, "color.ui.card"),
    tint: colour(theme, "color.ui.tint"),
    sub: colour(theme, "color.ui.sub"),
    accent: colour(theme, "color.ui.accent"),
    shadow: translucent(theme, "color.ui.shadow", "opacity.ui.shadow"),
    scrim: translucent(theme, "color.ui.shadow", "opacity.ui.scrim"),
    // MapLibre bakes near-black strokes into its glyph IMAGES, so on a dark control they
    // are black on near-black. There is no colour property to change — the image has to be
    // inverted.
    iconFilter: darkGround(theme) ? "invert(1)" : "none",
  };
}

/**
 * (T1411, owner 2026-12-04 on the Mapbox wordmark: "bottom left is good but can it be made smaller too?") WHERE A MAP
 * ENGINE'S OWN WORDMARK SITS (Mapbox's; MapLibre draws none): bottom-LEFT on the scale's grid line (`scaleLeft`), `gap`
 * above the scale's card, so it meets neither the scale nor the foot block (`insetBottom`: the key and mode row, a sheet);
 * a map with no scale has it where the scale would be. It cannot be made smaller: Mapbox's attribution guide says "You may
 * not style the Mapbox logo", and both SDKs offer only its visibility, corner and margins (Android `LogoSettings`, iOS
 * `LogoViewOptions`; @rnmapbox/maps `logoPosition`). dp from the map's bottom-left corner.
 */
export function wordmarkAt(insetBottom: number, scaleShown: boolean): { readonly left: number; readonly bottom: number } {
  const G = GEOMETRY;
  const bottom = insetBottom + G.scaleBottom + (scaleShown ? G.scaleTall + G.scaleCard + G.gap : 0);
  // one object per place: the same place on the next render is the same prop, so the engine is not asked again
  let at = WORDMARK_AT.get(bottom);
  if (!at) WORDMARK_AT.set(bottom, (at = Object.freeze({ left: G.scaleLeft, bottom })));
  return at;
}
const WORDMARK_AT = new Map<number, { readonly left: number; readonly bottom: number }>();

/** (T275) The scale control, lifted above the foot block with the credits. One line: `false` drops it, web and native. */
export const SHOW_SCALE = true;

/**
 * (T424) THE MAP'S CORNER FURNITURE, one geometry for the web and the phone: the scale bar bottom-LEFT, the credits chip
 * (and Esri's badge, while its imagery is drawn) bottom-RIGHT, both `bottom` over the foot block. Nothing else lives in the
 * bottom corners, so they cannot overlap while the scale (`scaleLeft + scaleMax`) ends left of where the credits begin
 * (`esriBadgeMax + gap + chip + right` in from the right edge); a test checks it at the narrowest width.
 * (T1212, option A "Tidy") ONE GRID: the scale and the © chip stand `right` / `scaleLeft` = 16 px in (`MAP_EDGE`), the search field's,
 * the rail's and the key chip's edge; their foot is `bottom` = 10 px up, the key chip's. The © is a 28 px chip in a
 * `target` = 44 px press (its box is `(target - chip) / 2` further out, so the chip itself sits on the grid).
 */
export const GEOMETRY = {
  // scaleTall: the scale's own height (its label's 15 + 2 px line, the 7 px ruler and its 1.5 px stroke, rounded up);
  // scaleCard: how far its card stands out above it (Map.native.tsx, T1400)
  scaleLeft: 16, scaleMax: 92, scaleBottom: 10, scaleTall: 26, scaleCard: 5,
  right: 16, bottom: 10, chip: 28, target: 44, gap: 6, esriBadgeMax: 100, cardMax: 340,
} as const;

