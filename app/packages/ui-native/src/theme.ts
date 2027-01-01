import { colour, salmonStatusColour, tempStepColour, translucent, waterStatusColour, STYLE_META } from "@app/map/colours";
import { BAND_SHORT_ORDER, FORECAST_MODELS, SALMON_MAP_STATUSES, SEASON_TOKEN, SEASONS, TEMP_STEPS, WATER_STATUSES, type ForecastModel,
         type SalmonMapStatus, type Season, type TempStep, type ClarityStep, type WaterStatus } from "@app/core";

/** (T1189) the five bands a forecast tile can wear (a band with no record has no tile) */
export type StandingBand = (typeof BAND_SHORT_ORDER)[number];
/** the middle of each band's percentile range (read off the flow ramp: `bandColours`) */
const BAND_MIDDLE: Readonly<Record<StandingBand, number>> =
  { "much-below": 0.05, below: 0.175, normal: 0.5, above: 0.825, "much-above": 0.95 };
/**
 * The palette the phone components paint with.
 *
 * NOTHING HERE IS A COLOUR. Every value is read from the ONE token set —
 * `packages/map/style/tokens.json` (what a colour means) + `themes/*.json` (its value per
 * theme), generated into the style by `pnpm style:build`. The app's own surfaces are the
 * `color.ui.*` tokens; the status colours, the stocking ramp, the survey and basemap swatches
 * are the very tokens the map paints with, so a legend swatch is the exact hex of the line
 * beside it.
 *
 * WHY THE MAP'S TOKENS ARE THE SOURCE, and not this file. There were two palettes: this one
 * (thirty-odd hexes per theme) and the map's. `@app/map` sits BELOW this package, so it could
 * never read these — which is how the gauge pill's border, MapLibre's controls and the map
 * markers each ended up with a typed-in copy (or a fallback) of a colour defined here. The
 * token files are the only place both sides can read, they are already gated (literals
 * rejected, every theme complete, ΔE and contrast held at build time), and they already carry
 * a colour-blind theme. So the palette moved there, and this file derives.
 *
 * `tools/check-colours.mjs` fails on a colour literal anywhere outside those files.
 * A colour-blind theme swaps the token values and nothing else changes.
 */
export interface Palette {
  /** The ground behind the app shell — darker than `wash`, so a sheet reads as lifted. */
  page: string;
  card: string; wash: string; tint: string; line: string; line2: string;
  ink: string; sub: string; faint: string;
  /** (T1342) the view strip's Conditions tab where no gauge fits: a grey between `sub` and the 4.5:1 floor (`color.ui.tab-none`) */
  tabNone: string;
  /** the Regulations page's size section: its side bar and head line (prototype --rule, round UR7) */
  rule: string;
  closed: string; restricted: string; open: string; quiet: string;
  /**
   * A WATER'S STATUS (closed / its own regulations / base only), from the map's own resolver
   * (`waterStatusColour`), so a search row wears the colour the map line beside it does.
   */
  waterStatus: Readonly<Record<WaterStatus, string>>;
  /** A TEMPERATURE STEP's colour, as the map paints a river and its gauge's dot (`tempStepColour`): the Conditions legend's swatches. */
  temp: Readonly<Record<TempStep, string>>;
  /** (T2181) how clear the water is, clear to dirty (`color.ui.clarity.c1`..`c4`) */
  clarity: Readonly<Record<ClarityStep, string>>;
  /**
   * (T1189) A STANDING BAND's TYPICAL colour, for the Conditions forecast row's key (`bandColours`: the flow ramp at the middle of
   * the band). A TILE is not painted with this: it takes the map's own ramp at its own percentile (`rampColour`).
   */
  band: Readonly<Record<StandingBand, string>>;
  /**
   * (T887) A SALMON STATUS's colour, as the Salmon map paints it (`salmonStatusColour`): the water page's salmon chips and
   * year bar wear the map line's colour. Light keep is its own green, not `open` (owner 2026-11-18); with option B's
   * bright cased line, keep here is `color.ui.salmon-keep`, the green that carries words.
   */
  salmon: Readonly<Record<SalmonMapStatus, string>>;
  accent: string; onAccent: string;
  /** Live-feed accent. Distinct from `accent`, which means "you chose this". */
  live: string;
  /**
   * (T814) THE COHO LOADER (start screen, curtain): `color.ui.coho.*`. `ink` and `red` are printed into its sprite sheet
   * (`pnpm coho:build`), never tinted, and pick which sheet (`cohoSheet`); `ground` is drawn behind it.
   */
  coho: { ink: string; red: string; ground: string };
  /**
   * ATTENTION, NOT A WATER'S STATUS — `color.ui.attention`: the sync icon's needs-a-refresh dot and a source's
   * "likely out of date" badge. It sits a few pixels from water drawn in the status colours, so it is none of them
   * (it was `closed`, and a red dot over the map read as "closed"); `theme.test.ts` holds it ΔE-clear of every status.
   */
  attention: string;
  /**
   * (T131) YOUR SAVED SPOT on a map — `color.ui.spot` / `color.ui.spot-ground`: the pin's mark (icon, frame, the
   * selected pin's fill) and its ground (the card). Neutral, so it is no water's status, flow or temperature colour and
   * not the accent of the you-are-here pin; `theme.test.ts` holds it ΔE-clear of every one of them.
   */
  spot: { mark: string; ground: string };
  /**
   * (T819 item 4) A SPOT'S PHOTOGRAPH FULL SCREEN — `color.ui.photo.ground` / `color.ui.photo.ink`: the viewer's black
   * ground and its white words and controls, the same look in every theme (it drew on `ink`, light grey in dark mode).
   */
  photo: { ground: string; ink: string };
  /**
   * A TOWN, not a water — `color.label.place`. The search results put places in their own
   * group above the waters, and the pin that marks a town on the map wears the same colour,
   * so "this row is that pin" reads without a legend. Neutral, like the basemap's own town
   * names: it was an orange that a deuteranope could not tell from the permit-only amber on
   * the same map (ΔE 0.7). Used as TEXT (the group's heading), so it holds 4.5:1.
   */
  place: string;
  /**
   * The ground of the places group: a warm band behind the town rows, so the group reads as
   * NOT WATER before a word of it is read. Faint on purpose — `sub` and `faint` grey fall
   * under 4.5:1 on any tint strong enough to see, so secondary text inside the band is
   * drawn in `place`, which holds it; `ink` holds it with room to spare.
   */
  placeBand: string;
  /**
   * (T165) THE WARNING on a page — `color.ui.warning`, a reference to the amber `status.own` (owner 2026-10-23: the map
   * draws no-access water dotted grey; the warning lives in the Regulations page's block): the block's bar.
   */
  warning: string;
  /**
   * (T147, T165) THE NO-ACCESS BLOCK'S GROUND: the warning amber laid at NO_ACCESS_BAND over the card, so the block that
   * leads a no-access water's Regulations page reads as a warning at a glance and the words on it stay ink, the link
   * included (held 7:1, theme.test.ts). Before T165 it was the map's no-access colour, now a grey.
   */
  noAccessBand: string;
  /** Stocking recency ramp, most recent first. Rule 29: every bucket coloured. */
  stock: readonly [string, string, string, string, string];
  /**
   * IDENTITY, NOT MAGNITUDE — one tone per donor in a panel, in weight order.
   *
   * These say "this pin is that row", nothing more. They are deliberately not a ramp: a
   * ramp would encode weight a second time, and the bar and the percentage already do
   * that, so the strongest colour would land on the heaviest donor and read as a severity.
   * Four, for the CORE_MEMBERS = 4 that usually carry the answer. A panel holds up to eight members per quantity
   * (MEMBERS_PER_QUANTITY in pipeline/gauges/consume/panel.py), so `donorTone` cycles these by the member's index in
   * the weight order: a fifth donor repeats the first's hue, and its row, pin and switch dot still match each other.
   * A silent member is not drawn as a row or a pin (owner 2026-10-22) and keeps its index, so no shown hue shifts.
   *
   * Separate from `stock` even though both are four-or-five arbitrary hues: reusing that
   * ramp would mean a change to how stocking recency is drawn silently repainting the
   * gauge map.
   *
   * AND EVERY ONE IS FAR FROM `accent`, which is the colour of the "you are here" marker
   * standing among them. The third of these was a violet at ΔE 11 from it, so on a map with
   * four gauges the reader could not tell which pin was the spot they had tapped — the one
   * thing on that map that is not a gauge. `theme.test.ts` holds the separation.
   */
  donor: readonly [string, string, string, string];
  /** Bathymetry: traced contours, and a scanned sheet. From the map theme. */
  survey: readonly [string, string];
  /** (T1401) private land's fill and edge (`color.parcel.private`), for the map key's "Private land" entry */
  parcelPrivate: string;
  /** (T1489) the map's Indigenous land fill (`color.indigenous.fill`): the land tags wear the map's own colour for each kind */
  indigenous: string;
  /** (T1554) the map's provincial and national park edge (`color.park.edge`): the "In ... Park" place chip wears it like the land tags wear theirs */
  park: string;
  /** (T1289) the depth bands' 13 steps, shallow to deep (`color.depth.0`..`12`), for the depth key */
  depthBands: readonly string[];
  /** (T1289) a charted lake's dotted FWA shore and its uncharted hatch (`color.chartshore`), for the depth key */
  chartShore: string;
  /** (T367) one colour per run species (by its name, "Chinook"…), for the Runs bar's chips and stacked histogram:
   *  `color.ui.run-species.*` — Okabe-Ito, colour-blind safe, the same in every theme (they sit on the card) */
  runSpecies: Readonly<Record<string, string>>;
  /** (T1332) one colour per run SEASON (`SEASONS`), for the Info card's fish-runs table: `color.ui.run-season.*`, each at least 3:1 on the card */
  runSeason: Readonly<Record<Season, string>>;
  /**
   * (T895, owner 2026-11-19) ONE COLOUR PER FLOW FORECAST MODEL — `color.ui.forecast.<model>` (CLEVER, COFFEE, ELF): its
   * trace, ribbon, end dot and legend switch on the Conditions chart, beside its own dash (`FORECAST_DASH`, @app/ui), so a
   * model switched on or off is told by colour and by pattern. Identity, not magnitude; held by forecast-models-cvd.test.ts.
   */
  forecast: Readonly<Record<ForecastModel, string>>;
  /** The plain basemap's own colours, for the basemap chooser's preview. */
  water: readonly [string, string];
  /** The flow ramp's low, normal and high (`color.flow.f1/f4/f7`), for the Layers sheet's Show preview. */
  flow: readonly [string, string, string];
  /** The satellite basemap's preview: water, forest, scrub. The same in every theme. */
  imagery: readonly [string, string, string];
  /** The dimming behind a bottom sheet. */
  scrim: string;
  /** (T856) the desktop's floating nav rail: the paper, part see-through, so the map shows under it */
  railGlass: string;
  /** (T842) The walkthrough's dim round its highlighted control: heavier than a sheet's, so it reads in both themes. */
  coachScrim: string;
  /**
   * Elevation. `boxShadow` — the `shadow*` props are deprecated in React Native 0.76+ and
   * warn on every render on web.
   */
  lift: { boxShadow: string; elevation: number };
  /** (T2181) the soft cards of the river and gauge pages: a faint shadow that spreads, no slab */
  softLift: { boxShadow: string; elevation: number };
  /** (T2181) the strip that says the water is coming up */
  rise: string;
  /** Corner radii. See RADIUS — the whole app reads these, nothing writes a literal. */
  r: Radii;
}

/**
 * HOW ROUND THE APP IS, in one place.
 *
 * Every corner used to be a literal at its call site: ten `borderRadius: 999` pills, eight
 * 12s, a 13, a 14, two 11s and a 22. Making the app less round meant finding thirty numbers
 * and hoping; changing one in isolation is how a screen ends up a millimetre off from the
 * one beside it, which nobody reports and everybody feels.
 *
 * SQUARE. A first pass set these to v1's 2-4px and it still read as rounded — at phone
 * scale a 3px radius is not a soft corner, it is a corner that looks like it was meant to
 * be soft and failed. Brutalism is not "less rounded", it is not rounded: the edge is a cut,
 * the border is a hairline of ink, and the shadow is an offset slab with no blur.
 *
 * The three names are kept even though they are all 0. They say what KIND of thing a corner
 * belongs to, so a future decision to soften one class of surface is one edit here rather
 * than a hunt through thirty call sites — which is the state this replaced.
 */
export interface Radii {
  /** Buttons, inputs, sheets, cards. The default. */
  box: number;
  /** Chips, swatches, small marks inside a box. */
  chip: number;
  /** What used to be a full pill. */
  pill: number;
  /** Explicitly nothing, where a call site wants to say so. */
  none: number;
  /** (T2181, jasij 2027-01-01: "the brutalist style is holding everything back", then the picked pictures) the cards of the river and gauge pages */
  soft: number;
  /** what stands inside such a card: a switch, its chosen half */
  softIn: number;
}

/** TRIAL ONLY: two strengths of the same step */
export const LOOK_B = (globalThis as any).__look === "b";
export const RADIUS: Radii = { box: 0, chip: 0, pill: 0, none: 0, soft: LOOK_B ? 6 : 0, softIn: LOOK_B ? 4 : 0 };

/**
 * (T257) A CIRCLE — the one round thing the square app draws: a dot, a badge, a radio's ring. Half its side, said as
 * such, so a corner radius is never a typed number (`tools/one-button.test.ts` refuses a literal `borderRadius`).
 */
export const round = (side: number): number => side / 2;

/** The regs page's spacing scale (the prototype's --s1..--s4; T22, tokens.md §3). */
export const SPACE = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32, s7: 48 } as const;
/** The regs page's side gutter (.row.ledger / .wstrip / .sec / #pins .pl padding). */
export const GUTTER = 16;
/** (T1395) A map overlay's edge (rail, key chip, attribution, search): the page gutter, one number. Applied to the rail, the foot line, the key card and the ©/scale (T1401). */
export const MAP_EDGE = GUTTER;

/**
 * T44 — THE WATER FRAME's layout (`WaterFrame`): what every view of a water (Regulations · Conditions · Map) shares, so
 * a view switch moves nothing both views draw (owner 2026-10-21: "switching between regulation and condition tab makes
 * the margin on the left change and everything move"). Only the frame reads these; a view sets no outer gutter, width
 * or header of its own (`tools/water-frame.test.ts`).
 *
 *   gutter        the side inset of the header and of every inset block (`WaterInset`) — the regs page's gutter
 *   maxWidth      the measure on a wide screen: the frame's column stops here and centres (was the Conditions view's
 *                 own `CONDITIONS_MAX`, which the other two views did not share — the desktop jump)
 *   headerTop     above the back row
 *   headerBottom  under the view strip
 *   headerHeight  the header box (top + the back row 32 + 4 + the strip 38 + bottom), held even with no back drawn
 *   titleHeight   the water's name row under it (`WaterTitle`: the regs header's name row, on every view)
 */
export const WATER_FRAME = {
  gutter: GUTTER, maxWidth: 1280, headerTop: SPACE.s3, headerBottom: SPACE.s2, headerHeight: 94, titleHeight: 48,
} as const;

/**
 * T45 — THE REGULATIONS VIEW ON A WIDE SCREEN (layout class `tablet` / `desktop`, @app/ui `useLayoutClass`), inside the
 * water frame's column (WATER_FRAME — unchanged: the frame stays 1280 so the three views share one header and one left
 * edge; the reading measure below is what keeps a line of the page short, the owner's "~720 for regs reading?"):
 *
 *   measure   the reading column, gutters included: about 70 characters of `regsBody` (15 px Archivo) a line, centred
 *             in the space beside the side column (measured in Chrome by tools/regs-wide-layout.test.ts: ≤ 80)
 *   side      the desktop side column (the day control, the sections as a list, the pinned lines), at the frame's left
 *   phone     nothing: a phone draws the page exactly as before (golden parity)
 */
export const REGS_WIDE = { measure: 560, side: 264 } as const;

/**
 * T45 — A SHEET ON A WIDE SCREEN is a centred dialog sized to its content, not a phone-height bottom sheet stretched
 * across the window (owner: "on desktop the sheet spans the whole 1280 px window … capped?"):
 *
 *   maxWidth   the dialog's width cap (a sheet's words wrap a little wider than the page's measure)
 *   inset      the least room left around it, every side
 *   maxHeight  its tallest, as a share of the window (its body scrolls past that)
 */
export const SHEET_DIALOG = { maxWidth: 640, inset: 24, maxHeight: 0.82 } as const;
/** (T1607, owner 2026-12-16 "B: right side panel") a desktop window's sheet: a panel this wide, the window's full height, at the right; the map stays beside it, undimmed */
export const SHEET_PANEL = { width: 400 } as const;

/**
 * T167 — THE MORE TAB AND ITS PAGES ON A WIDE SCREEN (owner 2026-10-23: "on desktop it feels a little lacking"):
 *
 *   maxWidth   the More tab's two columns together (the data's freshness beside the settings and pages), centred
 *   gap        between the two columns
 *   data       the data column's share of the row (the settings column takes 1)
 *   page       a menu page's reading column (Sources and credits, About, Report a problem, the Glossary), centred
 *   phone      nothing: a phone draws one edge-to-edge column, as before
 */
export const MORE_WIDE = { maxWidth: 1040, gap: 24, data: 1.15, page: 680 } as const;

/**
 * T859 — A MENU PAGE AT DESKTOP WIDTH is a card over the page, not a takeover (owner 2026-11-18: "it shouldnt take over
 * the entire page it should be a card that overlays … which you can click off to close"):
 *
 *   maxWidth   the card's width: the menu page's reading column (`MORE_WIDE.page`)
 *   inset      the least room left around it, every side
 *   maxHeight  its tallest, as a share of the window (its body scrolls past that)
 *   phone / tablet  nothing: the full-window page, as before
 */
export const MENU_CARD = { maxWidth: MORE_WIDE.page, inset: 24, maxHeight: 0.85 } as const;

/**
 * T46 — A FISH PICTURE never scales with the window (owner: "on desktop … they become hugeeee"):
 *
 *   maxWidth   the most a picture is ever drawn (a phone's sheet is 358 px across, so a phone never reaches it)
 *   minWidth   the least a look is drawn beside another before the row wraps
 *   gap        between two looks side by side
 */
export const FISH_PICTURE = { maxWidth: 360, minWidth: 180, gap: SPACE.s3 } as const;

/**
 * A HARD OFFSET SHADOW, not a blur.
 *
 * v1's signature, used on the search bar and every floating panel:
 * `box-shadow: 4px 4px 0` in solid black. It reads as a printed object on paper rather than
 * a pane of glass hovering over one, and it survives being small — a 14px blur on a 28px
 * control is a smudge. The app had a soft 14px material blur, which is the generic elevation
 * this design is explicitly not.
 *
 * The slab is `color.ui.shadow` (the ink, in the light theme; pure black on dark ground,
 * where the ink is pale) at `opacity.ui.shadow`.
 */
const HARD = (offset: number, colour: string) =>
  ({ boxShadow: `${offset}px ${offset}px 0 ${colour}`, elevation: offset });

const SOFT = (colour: string) => ({ boxShadow: `0 1px 2px ${colour}, 0 4px 16px ${colour}`, elevation: 1 });

/** (T147) How much of the no-access colour tints its block's ground. */
export const NO_ACCESS_BAND = 0.14;
/** `fill` laid over `under` at `alpha`, as one opaque colour (what the eye gets from a tint). */
export const laid = (fill: string, under: string, alpha: number): string => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [f, u] = [p(fill), p(under)];
  return `#${f.map((c, i) => Math.round(c * alpha + u[i]! * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;
};

const temps = (theme: string, satellite = false) =>
  Object.fromEntries(TEMP_STEPS.map(([s]) => [s, tempStepColour(theme, s, satellite)])) as Record<TempStep, string>;

/**
 * (T940) A PALETTE FOR A KEY DRAWN OVER SATELLITE: the water statuses, the salmon statuses and the river temperatures (T2151) in the satellite set the map
 * paints them in there (the same in light and dark; cvd has its own), so the key's swatches are the lines they explain. Everything else is the
 * theme's own (a card colour is not map paint).
 */
export function onSatellite(p: Palette, theme: string): Palette {
  return {
    ...p,
    waterStatus: Object.fromEntries(WATER_STATUSES.map((s) => [s, waterStatusColour(theme, s, true)])) as Record<WaterStatus, string>,
    salmon: { ...p.salmon,
              ...Object.fromEntries(SALMON_MAP_STATUSES.filter((s) => s !== "open").map((s) => [s, salmonStatusColour(theme, s, true)])) as
                Partial<Record<SalmonMapStatus, string>>,
              open: salmonStatusColour(theme, "open", true) },
    temp: temps(theme, true),
  };
}

/** Relative luminance and WCAG contrast of two `#rrggbb` colours. */
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/**
 * (T940, owner 2026-11-22: "Dark outline on swatch (Recommended)") THE SATELLITE KEY'S SWATCH OUTLINE: the satellite set is pale
 * (it is drawn on photographs), so on a pale card (light, colour-blind) a swatch under 3:1 (WCAG 1.4.11) gets a thin outline in
 * the theme's ink. A swatch that already reaches 3:1 on its card (dark's) gets none.
 */
export function satelliteKeyEdge(palette: Palette, colour: string): string | undefined {
  return ratio(colour, palette.card) < 3 ? palette.ink : undefined;
}

/** The status colours for one theme: the map's tokens, through the map's own resolver. */
const statusColours = (theme: string) => ({
  closed: colour(theme, "color.status.closed"),
  restricted: colour(theme, "color.status.restricted"),
  open: colour(theme, "color.status.open"),
  waterStatus: Object.fromEntries(WATER_STATUSES.map((s) => [s, waterStatusColour(theme, s)])) as
    Record<WaterStatus, string>,
  temp: temps(theme),
  clarity: { 0: colour(theme, "color.ui.clarity.c1"), 1: colour(theme, "color.ui.clarity.c2"), 2: colour(theme, "color.ui.clarity.c3"), 3: colour(theme, "color.ui.clarity.c4") },
  // (T887) keep on a card is `color.ui.salmon-keep`: the map's own keep, or (option B) the darker green that carries words
  salmon: { ...Object.fromEntries(SALMON_MAP_STATUSES.map((s) => [s, salmonStatusColour(theme, s)])) as Record<SalmonMapStatus, string>,
            open: colour(theme, "color.ui.salmon-keep") },
});

/** (T367, owner 2026-11-04: "differentiate the different species in [the histogram] by color") the run species with a
 *  colour token each (`color.ui.run-species.<name>`, in the map's token file): `Palette.runSpecies`. */
const RUN_SPECIES = ["Steelhead", "Chinook", "Chum", "Coho", "Pink", "Sockeye"] as const;

/**
 * One theme's palette, from the tokens.
 *
 * The legend swatches (`survey`, `water`, `stock`) are the map's own tokens, so they cannot
 * disagree with the map they explain. `stock` was five hexes here beside three map tokens,
 * and the legend promised five colours the map could not draw.
 */
export function paletteFor(theme: string): Palette {
  const c = (token: string) => colour(theme, token);
  return {
    page: c("color.ui.page"), card: c("color.ui.card"), wash: c("color.ui.wash"),
    tint: c("color.ui.tint"), line: c("color.ui.line"), line2: c("color.ui.line2"), rule: c("color.ui.rule"),
    ink: c("color.ui.ink"), sub: c("color.ui.sub"), faint: c("color.ui.faint"), tabNone: c("color.ui.tab-none"),
    ...statusColours(theme),
    band: bandColours(theme),
    quiet: c("color.ui.quiet"), accent: c("color.ui.accent"), onAccent: c("color.ui.on-accent"),
    live: c("color.ui.live"), attention: c("color.ui.attention"),
    coho: { ink: c("color.ui.coho.ink"), red: c("color.ui.coho.red"), ground: c("color.ui.coho.ground") },
    spot: { mark: c("color.ui.spot"), ground: c("color.ui.spot-ground") },
    photo: { ground: c("color.ui.photo.ground"), ink: c("color.ui.photo.ink") },
    place: c("color.label.place"), placeBand: c("color.ui.place-band"),
    warning: c("color.ui.warning"),
    noAccessBand: laid(c("color.ui.warning"), c("color.ui.card"), NO_ACCESS_BAND),
    stock: [c("color.stock.season"), c("color.stock.year"), c("color.stock.recent"),
            c("color.stock.decade"), c("color.stock.old")],
    donor: [c("color.ui.donor.1"), c("color.ui.donor.2"), c("color.ui.donor.3"),
            c("color.ui.donor.4")],
    survey: [c("color.survey.digitised"), c("color.survey.sheet")],
    parcelPrivate: c("color.parcel.private"),
    indigenous: c("color.indigenous.fill"),
    park: c("color.park.edge"),
    depthBands: Array.from({ length: 13 }, (_v, i) => c(`color.depth.${i}`)),
    chartShore: c("color.chartshore"),
    runSpecies: Object.fromEntries(RUN_SPECIES.map((n) => [n, c(`color.ui.run-species.${n.toLowerCase()}`)])),
    runSeason: Object.fromEntries(SEASONS.map((n) => [n, c(SEASON_TOKEN[n])])) as Record<Season, string>,
    forecast: Object.fromEntries(FORECAST_MODELS.map((m) => [m, c(`color.ui.forecast.${m.toLowerCase()}`)])) as
      Record<ForecastModel, string>,
    water: [c("color.lake.fill"), c("color.water.mapped")],
    flow: [c("color.flow.f1"), c("color.flow.f4"), c("color.flow.f7")],
    imagery: [c("color.ui.imagery.water"), c("color.ui.imagery.forest"),
              c("color.ui.imagery.scrub")],
    scrim: translucent(theme, "color.ui.shadow", "opacity.ui.scrim"),
    railGlass: translucent(theme, "color.ui.card", "opacity.ui.rail"),
    coachScrim: translucent(theme, "color.ui.coach-scrim", "opacity.ui.coach-scrim"),
    lift: HARD(3, translucent(theme, "color.ui.shadow", "opacity.ui.shadow")),
    softLift: SOFT(translucent(theme, "color.ui.shadow", "opacity.ui.soft-shadow")), rise: c("color.ui.rise"),
    r: RADIUS,
  };
}

export const LIGHT: Palette = paletteFor("light");
export const DARK: Palette = paletteFor("dark");

/**
 * The colour-blind theme. NOT "the light theme with different status hues" — which is
 * exactly what it was, and why it did not work.
 *
 * `{ ...LIGHT, ...outcomes("cvd") }` swapped four colours and inherited everything else, so
 * every ramp added to the palette afterwards silently joined this theme wearing the light
 * theme's hues (see `tools/cvd.test.ts` and git history of app/design/colour.md, deleted in T87, for what that shipped). Its
 * values now live in `themes/cvd.json`, which names every token like any other theme: the
 * categorical hues follow Okabe & Ito's Color Universal Design set and the stocking ramp is
 * cividis, trimmed at the light end.
 */
export const CVD: Palette = paletteFor("cvd");

/**
 * (T1511, owner 2026-12-10: "stronger fills") how strongly the chart's two range shades are drawn, in ink: the 10th-90th
 * band, then the middle half laid over it. The plot and its key both read these, so the key's squares are the plot's.
 */
export const RANGE_FILL = { band: 0.12, middle: 0.26 } as const;

export const THEMES = { light: LIGHT, dark: DARK, cvd: CVD } as const;
export type ThemeName = keyof typeof THEMES;
/** (T2144) what Settings offers: a palette, or "auto", the phone's own light or dark as it changes */
export type ThemePick = ThemeName | "auto";

/**
 * (refinement pass) THE RAMP AS THE MAP INTERPOLATES IT: each colour at the percentile its stop names (0, 10, 25, 50, 75,
 * 90, 100 — `colorModes.stream.standing.stops` in the style metadata, which the map's own expression reads), as 0–1.
 * The legend drew the seven colours as seven EQUAL blocks, so a gauge mark at the 20th percentile stood on f2's block
 * while the map painted it nearly f3, and "normal" (the middle half of the record) looked like one seventh of the scale.
 */
export function flowRampStops(theme: string): readonly { at: number; colour: string }[] {
  const mode = STYLE_META.colorModes.stream?.standing as { stops?: [number, { token: string }][] } | undefined;
  return (mode?.stops ?? []).filter(([at]) => at >= 0 && at <= 100)
    .map(([at, ref]) => ({ at: at / 100, colour: colour(theme, ref.token) }));
}

/**
 * (T1189) A VALUE'S COLOUR ON THE FLOW RAMP, AS THE MAP DRAWS IT: the map paints a percentile with a LINEAR `interpolate` over
 * these stops (`style.ts`, the standing mode's `scale: "continuous"`), so this is the same interpolation, in sRGB, once: the
 * forecast row's tiles and key read their colours here and nowhere else. A river at the 30th percentile is the map's colour a
 * fifth of the way from the p25 stop to the p50 one, under a tile that is that colour. Off either end: the end colour.
 */
export function rampColour(stops: readonly { at: number; colour: string }[], at: number): string {
  if (!stops.length) throw new Error("the flow ramp has no stops");
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const first = stops[0]!, last = stops[stops.length - 1]!;
  if (at <= first.at) return first.colour;
  if (at >= last.at) return last.colour;
  const hi = stops.findIndex((s) => s.at >= at), lo = stops[hi - 1]!, up = stops[hi]!;
  const k = (at - lo.at) / (up.at - lo.at);
  const [a, b] = [rgb(lo.colour), rgb(up.colour)];
  return `#${a.map((c, i) => Math.round(c + (b[i]! - c) * k).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * (T1189, PROPOSAL: one typical colour per band for the KEY) each band's swatch: the flow ramp at the MIDDLE of the band (the
 * band's own percentile range: p0-10, 10-25, 25-75, 75-90, 90-100 -> the knots `standing()` breaks at). The tiles do NOT wear
 * this: they wear the ramp at their own percentile (`rampColour`), so a tile and the map agree; the arrow and the word say the band.
 */
export function bandColours(theme: string): Record<StandingBand, string> {
  const stops = flowRampStops(theme);
  return Object.fromEntries(BAND_SHORT_ORDER.map((b) => [b, rampColour(stops, BAND_MIDDLE[b])])) as Record<StandingBand, string>;
}

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/** (T1189) THE INK AN ARROW WEARS ON a ramp colour: the palette's ink or its card, whichever holds more (never under 3:1: pinned for every percentile, every theme). */
export function inkOn(fill: string, p: Pick<Palette, "ink" | "card">): string {
  return contrastRatio(p.ink, fill) >= contrastRatio(p.card, fill) ? p.ink : p.card;
}

/** (T1189, PROPOSAL: how pale) how much of its band colour a "forecast unsure" tile keeps over the card. */
export const FORECAST_PALE_ALPHA = 0.3;

/** (T377) the colour the map gives water no gauge speaks for (`color.water.ungauged`, the standing mode's `missing`). */
export function ungaugedColour(theme: string): string {
  return colour(theme, "color.water.ungauged");
}

/** (T1688) The Depth map's Key bars: a pale, a middle and a deep step of its own depth colours. */
export function depthLead(theme: string): readonly string[] {
  return ["color.depth.1", "color.depth.6", "color.depth.12"].map((t) => colour(theme, t));
}

/** (T1307) the colour the Depth colouring gives a lake with no chart (`color.survey.none`): the key's "No depth lines" swatch is what the map draws. */
export function unchartedColour(theme: string): string {
  return colour(theme, "color.survey.none");
}

/**
 * THE EXPECTED-CHANGE RAMP (T52) as the map interpolates it: the same `standing` mode's stops in the change domain
 * (200–300, `CHANGE_RAMP_BASE` in @app/ui), each at its coded ratio, as 0–1 — falling at the left, rising at the right.
 */
export function changeRampStops(theme: string): readonly { at: number; colour: string }[] {
  const mode = STYLE_META.colorModes.stream?.standing as { stops?: [number, { token: string }][] } | undefined;
  return (mode?.stops ?? []).filter(([at]) => at >= 200)
    .map(([at, ref]) => ({ at: (at - 200) / 100, colour: colour(theme, ref.token) }));
}

