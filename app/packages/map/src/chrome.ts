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
 * (T1431 pick A, T1428, T1420; owner 2026-12-05) THE ROW OVER THE FOOT LINE: one row of the map's own furniture, `rowFoot` over
 * the foot block (`insetBottom`: the floating line, a sheet), from the left: the Mapbox logo (Mapbox maps only), the credit
 * button, the scale, then Esri's badge (while its imagery is drawn). On a Mapbox map the credit button is the SDK's own (i)
 * (a button of ours would need Mapbox's approval; the logo "may not be styled", so it keeps the SDK's size and its two
 * margins are all that is set); everywhere else it is our ©. The button is a 44 px press (`target`) round a `chip`-wide
 * glyph, and the scale stands `buttonGap` after the glyph (its card reaches 6 px out and the press box 8, so nothing is
 * covered). One function, so the web's CSS, the phone's views and both engines' props read the same numbers.
 * dp from the map's bottom-left corner (the web adds its nav rail's `insetLeft`).
 */
export interface FootRow {
  /** the engine's logo: its left and bottom margins (Mapbox's; a map with no engine logo never reads them) */
  readonly logo: { readonly left: number; readonly bottom: number };
  /** the credit button's 44 px press box: its left and bottom edges */
  readonly credit: { readonly left: number; readonly bottom: number };
  /** where the scale's left edge stands (it is where the scale would be, on a map with none) */
  readonly scaleLeft: number;
  /** the scale's own foot: the row's foot (its card reaches `scaleRing` out all round) */
  readonly foot: number;
  /** where Esri's badge begins: after the widest scale, or in the scale's place on a map with none */
  readonly badgeLeft: number;
  /** the badge's foot, centred on the scale */
  readonly badgeBottom: number;
  /** the row's top: the scale's card's top, over which a line of words (the opening credit) stands */
  readonly top: number;
  /** the badge stands on its own line over the row (a Mapbox logo plus Esri's badge, at a narrow width): `badgeLeft` / `badgeBottom` say where */
  readonly stacked: boolean;
}
/**
 * (T1431) WHAT AN ENGINE DRAWS OF THE MAP'S CREDITS, said once by the engine (`native/mapbox/View.tsx`
 * `MAPBOX_CREDITS`): `logo` its own logo (Mapbox's), `sdkButton` its own credit button (Mapbox's (i)). With no button of its
 * own the credit button is ours (the ©). The web has no engine of that kind: `NO_ENGINE_CREDITS`. The shell reads these and
 * names no engine.
 */
export interface EngineCredits {
  readonly logo: boolean; readonly sdkButton: boolean;
  /** (T1435) our printed credit line stands over the row, and the row has no credit button (the SDK's (i) is off) */
  readonly line: boolean;
}
export const NO_ENGINE_CREDITS: EngineCredits = { logo: false, sdkButton: false, line: false };
/** The Mapbox logo's box: 85 x 21 (iOS `LogoView`, Regular); the SDK sets it and it is never restyled. */
export const MAPBOX_LOGO = { width: 85, height: 21 } as const;
const ROWS = new Map<string, FootRow>();
/** What `footRow` needs beyond the engine's logo and the scale: the window's width, and whether Esri's badge is drawn. */
export interface FootRowOpts {
  /** the window's width (px); a row whose badge cannot end inside it puts the badge on its own line above (`stacked`) */
  readonly width?: number;
  /** is Esri's badge drawn (satellite with a provider that asks for one)? Absent: no */
  readonly badge?: boolean;
  /** (T1435) the printed credit line stands over the row: no credit button in the row, the scale follows the logo */
  readonly line?: boolean;
}
export function footRow(insetBottom: number, engineLogo: boolean, scaleShown: boolean, opts: FootRowOpts = {}): FootRow {
  const { width = Infinity, badge = false, line = false } = opts;
  const key = `${insetBottom}|${engineLogo}|${scaleShown}|${width}|${badge}|${line}`;
  let row = ROWS.get(key);
  if (!row) {
    const G = GEOMETRY;
    const foot = insetBottom + G.scaleBottom;
    const mid = foot + G.scaleTall / 2;                         // the row's middle line: the scale's centre
    const out = (G.target - G.chip) / 2;
    const credit = { left: G.scaleLeft + (engineLogo ? MAPBOX_LOGO.width : -out), bottom: insetBottom };
    const scaleLeft = line ? G.scaleLeft + (engineLogo ? MAPBOX_LOGO.width : 0) + G.buttonGap : credit.left + out + G.chip + G.buttonGap;
    const inRow = scaleShown ? scaleLeft + G.scaleMax + G.scaleRing + G.gap : scaleLeft;
    // THE MAPBOX LOGO + ESRI'S BADGE AT A PHONE'S WIDTH do not fit in one row (the logo's 85 px move everything right): the
    // badge then stands on its own line over the row, from the grid's left edge, and the row's top rises over it
    const stacked = badge && inRow + G.esriBadgeMax > width - G.scaleLeft;
    const top = foot + G.scaleTall + G.scaleCard;
    ROWS.set(key, row = Object.freeze({
      logo: Object.freeze({ left: G.scaleLeft, bottom: Math.round(mid - MAPBOX_LOGO.height / 2) }),
      credit: Object.freeze(credit), scaleLeft, foot, stacked,
      badgeLeft: stacked ? G.scaleLeft : inRow,
      badgeBottom: stacked ? top + G.gap : Math.round(mid - G.chip / 2),
      top: stacked ? top + G.gap + G.chip : top,
    }));
  }
  return row;
}

/** (T275) The scale control, lifted above the foot block with the credits. One line: `false` drops it, web and native. */
export const SHOW_SCALE = true;

/**
 * (T424, T1431) THE MAP'S FURNITURE, one geometry for the web and the phone: the row over the foot (`footRow` above) holds the
 * credit button, the scale and Esri's badge, all bottom-LEFT, on the one grid (`scaleLeft` = 16 px = `MAP_EDGE`, the search
 * field's, the rail's and the key chip's edge); the © is a `chip` = 28 px glyph in a `target` = 44 px press (its box is
 * `(target - chip) / 2` further out, so the glyph itself sits on the grid). A test checks the row at the narrowest width.
 */
export const GEOMETRY = {
  // scaleTall: the scale's own height (its label's 15 + 2 px line, the 7 px ruler and its 1.5 px stroke, rounded up);
  // scaleCard: how far its card stands out above it (native/ScaleBar.tsx, T1400)
  scaleLeft: 16, scaleMax: 92, scaleBottom: 8, scaleTall: 26, scaleCard: 5, scaleRing: 6, buttonGap: 14,
  right: 16, bottom: 10, chip: 28, target: 44, gap: 6, esriBadgeMax: 100, cardMax: 340,
  // (T1435) the printed credit line: its words (12 px, the floor for words) and its card's height with the frame (14 + 2 x 4 + 2 x 1)
  lineFont: 12, lineHeight: 14, lineCard: 24,
} as const;

