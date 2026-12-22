/**
 * Reading the app's chrome out of the one palette.
 *
 * The token set (`style/tokens.json` + `style/themes/*`) holds every colour the app has: the
 * map's paint AND the phone's surfaces (`color.ui.*`). This file is how both sides read it
 * without either typing a value — `palette` in @app/ui-native and MapLibre's own controls
 * below are built from here.
 */
import { GEOMETRY, SCALE_RULER } from "./geometry";
import { TEXT_GROWTH_CAP } from "./textCap";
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
    line: colour(theme, "color.ui.line"),
    line2: colour(theme, "color.ui.line2"),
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
 * (T1464 pick C, owner 2026-12-07; before it T1431 pick A, T1428, T1420) THE ROW OVER THE FOOT LINE: one row of the map's own
 * furniture, `rowBottom` over the foot block (T1497: the row stands UNDER the key and the switch, in the `creditRow` the foot line keeps) (`insetBottom`: the floating line, a sheet). From the left: the Mapbox logo (Mapbox
 * maps only; the SDK's size, never styled), then Esri's badge (while its imagery is drawn); at the RIGHT edge the credit words,
 * bare (`PrintedCredit`), bottom on the logo's middle line, growing up as they wrap. The scale is not in this row: it stands at
 * the top under the day chip (`scaleAt`). One function, so the web's CSS, the phone's views and both engines' props read the same
 * numbers. dp from the map's bottom-left corner (the web adds its nav rail's `insetLeft`).
 */
export interface FootRow {
  /** the engine's logo: its left and bottom margins (Mapbox's; a map with no engine logo never reads them) */
  readonly logo: { readonly left: number; readonly bottom: number };
  /** the row's foot: `rowBottom` over the foot block */
  readonly foot: number;
  /** where the row's left furniture ends: the printed words keep right of it (the words' own widest is the width less this and `right`) */
  readonly wordsLeft: number;
  /** where the words' right edge stands: the grid's `right`, or clear of a small map's own button */
  readonly wordsRight: number;
  /** the credit words' foot: on the logo's middle line, one line of them */
  readonly wordsBottom: number;
  /** where Esri's badge begins: after the logo */
  readonly badgeLeft: number;
  /** the badge's foot, centred on the row's middle line */
  readonly badgeBottom: number;
  /** the badge stands on its own line over the row (a narrow window: the badge would leave the words under 140 px): `badgeLeft` / `badgeBottom` say where */
  readonly stacked: boolean;
}
/**
 * (T1431) WHAT AN ENGINE DRAWS OF THE MAP'S CREDITS, said once by the engine (`native/mapbox/View.tsx`
 * `MAPBOX_CREDITS`): `logo` its own logo (Mapbox's). Its credit button is off on both maps: the credit is our printed words
 * (`PrintedCredit`) at the row's right edge, a tap on them opens the card. The web has no engine logo: `NO_ENGINE_CREDITS`.
 * The shell reads these and names no engine.
 */
export interface EngineCredits { readonly logo: boolean }
/** (T1464) the web draws no engine logo; its credit is our printed words (same as the phone's, other words) */
export const NO_ENGINE_CREDITS: EngineCredits = { logo: false };
/** The Mapbox logo's box: 85 x 21 (iOS `LogoView`, Regular); the SDK sets it and it is never restyled. */
export const MAPBOX_LOGO = { width: 85, height: 21 } as const;
const ROWS = new Map<string, FootRow>();
/** What `footRow` needs beyond the engine's logo: the window's width, and whether Esri's badge is drawn. */
export interface FootRowOpts {
  /** the window's width (px); a row whose badge would leave the words under `wordsMin` puts the badge on its own line above (`stacked`) */
  readonly width?: number;
  /** is Esri's badge drawn (satellite with a provider that asks for one)? Absent: no */
  readonly badge?: boolean;
  /** (T1464) the screen's own 44 px button stands at the map's right foot (MapProps.cornerButton), so the words end before it. (T1532) Not a
   *  small map as such: since T1507 dropped its ⤢, a small map's words stand `right` (MAP_EDGE) from the corner like every map's. */
  readonly small?: boolean;
  /** (T1532, owner 2026-12-11 "not in the corner ... it looks goofy") a small map with no foot line under it (`creditsChip`): the row's
   *  middle line stands so the 28 px credits mark is `right` (MAP_EDGE) up from the bottom as it is in from the side */
  readonly corner?: boolean;
}
/**
 * (T1536 A, owner 2026-12-11 "move the Mapbox logo clear of the Key button") A SMALL MAP'S KEY BUTTON stands just over its credits row
 * (`corner`), so the logo, the words and the "i" are never under it: dp from the map's bottom to the button's bottom. The same on both
 * engines (the row is a logo's height whether or not the engine draws one).
 */
export function smallKeyBottom(): number {
  const row = footRow(0, true, { corner: true });
  return Math.round(row.foot + MAPBOX_LOGO.height + GEOMETRY.gap);
}
export function footRow(insetBottom: number, engineLogo: boolean, opts: FootRowOpts = {}): FootRow {
  const { width = Infinity, badge = false, small = false, corner = false } = opts;
  const key = `${insetBottom}|${engineLogo}|${width}|${badge}|${small}|${corner}`;
  let row = ROWS.get(key);
  if (!row) {
    const G = GEOMETRY;
    const foot = insetBottom + (corner ? G.right + G.chip / 2 - MAPBOX_LOGO.height / 2 : G.rowBottom);
    const mid = foot + MAPBOX_LOGO.height / 2;                  // the row's middle line: the logo's centre
    const wordsRight = small ? G.cornerButton : G.right;
    const afterLogo = G.scaleLeft + (engineLogo ? MAPBOX_LOGO.width + G.buttonGap : 0);
    const badgeLeft0 = afterLogo;
    // THE BADGE BESIDE THE WORDS needs the words their least (`wordsMin`); a window too narrow for both stands the badge on its own line over the row
    const stacked = badge && badgeLeft0 + G.esriBadgeMax + G.gap + G.wordsMin + wordsRight > width;
    const top = foot + MAPBOX_LOGO.height;
    ROWS.set(key, row = Object.freeze({
      logo: Object.freeze({ left: G.scaleLeft, bottom: Math.round(mid - MAPBOX_LOGO.height / 2) }),
      foot, stacked,
      wordsRight,
      wordsLeft: badge && !stacked ? badgeLeft0 + G.esriBadgeMax + G.gap : afterLogo,
      wordsBottom: Math.round(mid - G.lineHeight / 2),
      badgeLeft: stacked ? G.scaleLeft : badgeLeft0,
      badgeBottom: stacked ? top + G.gap : Math.round(mid - G.chip / 2),
    }));
  }
  return row;
}

/**
 * (T1464) WHERE THE SCALE STANDS: at the top, on the grid's left edge, no box (a line and its label with a light halo), under
 * the top-left corner's stack (the day chip) or, where the corner is empty (Conditions, Runs, while searching), in the chip's
 * place. `top` is dp under the app's bar (`insetTop`): the corner starts `cornerTop` down; the stack under it is
 * `cornerHeight` tall (`MapScreen` measures it and says it as `MapProps.cornerHeight`; before a measure, one day chip,
 * `dayChip`), then `cornerGap` more. The same numbers for the phone's `ScaleBar` and the web's CSS, and `MapScreen`'s corner and
 * `CornerStrip`'s chip read them from `GEOMETRY`, so the three never drift.
 */
export function scaleAt(insetTop: number, cornerHeight: number = GEOMETRY.dayChip): { left: number; top: number } {
  const under = cornerHeight > 0 ? cornerHeight + GEOMETRY.cornerGap : 0;
  return { left: GEOMETRY.scaleLeft, top: insetTop + GEOMETRY.cornerTop + under };
}

/**
 * (T1532, the logo on the scale bar at text 1.3) WHERE THE SCALE ENDS: dp from the map's top to the foot of its ruler, at the reader's text
 * size (the label grows with it, to `TEXT_GROWTH_CAP`; the web's is 1). Nothing at the map's foot (the credits row, the open key) rises
 * past it (`creditsCeiling`).
 */
export function scaleFoot(insetTop: number, cornerHeight: number | undefined, fontScale = 1): number {
  const grow = Math.min(Math.max(fontScale || 1, 1), TEXT_GROWTH_CAP);
  return Math.ceil(scaleAt(insetTop, cornerHeight).top + SCALE_RULER.line * grow + SCALE_RULER.above + SCALE_RULER.tick);
}
/**
 * (T1418, T1484) THE SCALE'S BOX WIDTH WHEN ITS LABEL OUTGROWS THE RULER: past the default text size the label ("5 km") is wider
 * than a short ruler; 0 at the default size (the box is the ruler). `ScaleBar` draws it; `labelRoom` keeps tags clear of it.
 */
export function scaleLabelWidth(label: string, fontScale: number): number {
  const grow = Math.min(Math.max(fontScale || 1, 1), TEXT_GROWTH_CAP);
  return grow > 1 ? Math.ceil([...label].length * 7.2 * grow) + 2 * SCALE_RULER.padLeft : 0;
}
/** (T1484) the widest label the scale shows ("100 km"), for room kept before the scale is measured */
export const WIDEST_SCALE_LABEL = "100 km";
/** (T1532) the credits row's height over its bottom (`footRow`'s foot, then the logo's height): the same on both engines */
export function creditsRowHeight(): number {
  return Math.ceil(footRow(0, true).foot + MAPBOX_LOGO.height);
}

/** (T275) The scale control: one line, `false` drops it, web and native. */
export const SHOW_SCALE = true;
/** (T621, T1687) the phone's own + / − stack on a small map: px in from the top and the right, and where its foot is (two 36 px buttons,
 *  their hairlines), so a button that stands under it (`MapLayersMini`) asks here */
export const PHONE_ZOOM = { edge: 10, foot: 80 } as const;

export { GEOMETRY };
