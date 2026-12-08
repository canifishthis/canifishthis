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
 * (T1462 pick C, owner 2026-12-07; before it T1431 pick A, T1428, T1420) THE ROW OVER THE FOOT LINE: one row of the map's own
 * furniture, `rowBottom` over the foot block (`insetBottom`: the floating line, a sheet). From the left: the Mapbox logo (Mapbox
 * maps only; the SDK's size, never styled), then Esri's badge (while its imagery is drawn); at the RIGHT edge the credit words,
 * bare (`PrintedCredit`), bottom on the logo's middle line, growing up as they wrap. The scale is not in this row: it stands at
 * the top under the day chip (`scaleAt`). With `line` false (no printed words) a "©" button of ours stands after the logo (a
 * test-only path, no engine uses it). One function, so the web's CSS, the phone's views and both engines' props read the same
 * numbers. dp from the map's bottom-left corner (the web adds its nav rail's `insetLeft`).
 */
export interface FootRow {
  /** the engine's logo: its left and bottom margins (Mapbox's; a map with no engine logo never reads them) */
  readonly logo: { readonly left: number; readonly bottom: number };
  /** the credit button's 44 px press box: its left and bottom edges (the "©" path only) */
  readonly credit: { readonly left: number; readonly bottom: number };
  /** the row's foot: `rowBottom` over the foot block */
  readonly foot: number;
  /** where the row's left furniture ends: the printed words keep right of it (the words' own widest is the width less this and `right`) */
  readonly wordsLeft: number;
  /** where the words' right edge stands: the grid's `right`, or clear of a small map's own button */
  readonly wordsRight: number;
  /** the credit words' foot: on the logo's middle line, one line of them */
  readonly wordsBottom: number;
  /** where Esri's badge begins: after the logo (or the ©) */
  readonly badgeLeft: number;
  /** the badge's foot, centred on the row's middle line */
  readonly badgeBottom: number;
  /** the row's top (one line of words, the logo): over it stand the opening credit (the "©" path) and a stacked badge */
  readonly top: number;
  /** the badge stands on its own line over the row (a narrow window: the badge would leave the words under 140 px): `badgeLeft` / `badgeBottom` say where */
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
  /** (T1435, T1462) our printed credit words stand at the row's right edge, and the row has no credit button */
  readonly line: boolean;
}
/** (T1462) the web draws no engine logo or button of the engine's; its credit is our printed words (same as the phone's, other words) */
export const NO_ENGINE_CREDITS: EngineCredits = { logo: false, sdkButton: false, line: true };
/** The Mapbox logo's box: 85 x 21 (iOS `LogoView`, Regular); the SDK sets it and it is never restyled. */
export const MAPBOX_LOGO = { width: 85, height: 21 } as const;
const ROWS = new Map<string, FootRow>();
/** What `footRow` needs beyond the engine's logo: the window's width, and whether Esri's badge is drawn. */
export interface FootRowOpts {
  /** the window's width (px); a row whose badge would leave the words under `wordsMin` puts the badge on its own line above (`stacked`) */
  readonly width?: number;
  /** is Esri's badge drawn (satellite with a provider that asks for one)? Absent: no */
  readonly badge?: boolean;
  /** (T1435) the printed credit words stand at the right: no credit button in the row. Absent: the "©" button after the logo */
  readonly line?: boolean;
  /** (T1462) a small map in a card (`creditsChip`): its own 44 px button (the ⤢ of a water's map) stands at the right foot, so the words end before it */
  readonly small?: boolean;
}
export function footRow(insetBottom: number, engineLogo: boolean, opts: FootRowOpts = {}): FootRow {
  const { width = Infinity, badge = false, line = false, small = false } = opts;
  const key = `${insetBottom}|${engineLogo}|${width}|${badge}|${line}|${small}`;
  let row = ROWS.get(key);
  if (!row) {
    const G = GEOMETRY;
    const foot = insetBottom + G.rowBottom;
    const mid = foot + MAPBOX_LOGO.height / 2;                  // the row's middle line: the logo's centre
    const out = (G.target - G.chip) / 2;
    const credit = { left: G.scaleLeft + (engineLogo ? MAPBOX_LOGO.width : -out), bottom: insetBottom };
    const wordsRight = small ? G.cornerButton : G.right;
    const afterLogo = G.scaleLeft + (engineLogo ? MAPBOX_LOGO.width + G.buttonGap : 0);
    const badgeLeft0 = line ? afterLogo : credit.left + out + G.chip + G.buttonGap;
    // THE BADGE BESIDE THE WORDS needs the words their least (`wordsMin`); a window too narrow for both stands the badge on its own line over the row
    const stacked = badge && badgeLeft0 + G.esriBadgeMax + G.gap + G.wordsMin + wordsRight > width;
    const top = foot + MAPBOX_LOGO.height;
    ROWS.set(key, row = Object.freeze({
      logo: Object.freeze({ left: G.scaleLeft, bottom: Math.round(mid - MAPBOX_LOGO.height / 2) }),
      credit: Object.freeze(credit), foot, stacked,
      wordsRight,
      wordsLeft: badge && !stacked ? badgeLeft0 + G.esriBadgeMax + G.gap : afterLogo,
      wordsBottom: Math.round(mid - G.lineHeight / 2),
      badgeLeft: stacked ? G.scaleLeft : badgeLeft0,
      badgeBottom: stacked ? top + G.gap : Math.round(mid - G.chip / 2),
      top: stacked ? top + G.gap + G.chip : top,
    }));
  }
  return row;
}

/**
 * (T1462) WHERE THE SCALE STANDS: at the top, under the day chip, on the grid's left edge, no box (a line and its label with a
 * light halo). `top` is dp under the app's bar (`insetTop`): the corner's own 8, the chip's 44 press and 8 more
 * (`GEOMETRY.scaleTop`). The same numbers for the phone's `ScaleBar` and the web's CSS.
 */
export function scaleAt(insetTop: number): { left: number; top: number } {
  return { left: GEOMETRY.scaleLeft, top: insetTop + GEOMETRY.scaleTop };
}

/** (T275) The scale control: one line, `false` drops it, web and native. */
export const SHOW_SCALE = true;

/**
 * (T424, T1431, T1462) THE MAP'S FURNITURE, one geometry for the web and the phone: the row over the foot (`footRow` above) holds
 * the logo, Esri's badge and (at the right) the credit words on the one grid (`scaleLeft` = 16 px = `MAP_EDGE`, the search
 * field's, the rail's and the key chip's edge); the scale stands at the top (`scaleAt`).
 */
export const GEOMETRY = {
  // scaleTop: from the bar's foot to the scale's top: the corner's 8, the day chip's 44, 8 more
  scaleLeft: 16, scaleMax: 92, rowBottom: 8, scaleTop: 60, buttonGap: 14,
  right: 16, cornerButton: 60, bottom: 10, chip: 28, target: 44, gap: 6, esriBadgeMax: 100, cardMax: 340,
  // (T1435) the printed credit words: 12 px (the floor for words) on a 14 px line; `wordsMin` the least width they are given before the badge stacks
  lineFont: 12, lineHeight: 14, wordsMin: 140,
} as const;
