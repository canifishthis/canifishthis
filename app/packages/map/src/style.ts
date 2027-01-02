/**
 * The generated style plus its runtime metadata. BOTH adapters import this and nothing
 * else. If an adapter needs "one more layer" or "a slightly different colour here", it
 * belongs in layers.source.json — otherwise the platforms diverge and nothing catches it.
 */
import { TEMP_STEPS, tempStepToken, WATER_STATUS, type DayProfiles, type MethodDay, type SalmonDay,
         type SalmonMapStatus, type TempStep, type WaterStatus }
  from "@app/core";
import style from "../style/style.json" with { type: "json" };
import meta from "../style/style.meta.json" with { type: "json" };

export interface LayerGroup {
  id: string; label: string; toggleable: boolean; defaultVisible: boolean;
}
export interface MapView {
  id: string; label: string; default?: boolean;
  /** layerId -> colour mode name */
  modes: Record<string, string>;
  /**
   * Layers this view does not draw at all.
   *
   * Separate from the group toggles, which are a USER's choice among the things a view
   * offers. This is the view's own: the Conditions map does not draw administrative
   * boundaries because "which regulations table governs here" is not the question it asks.
   * The app cannot express that through `groups` — `admin` is deliberately not toggleable —
   * and trying produced a refused call and a boundary that kept drawing.
   */
  hide?: string[];
  /**
   * Layers this view ALONE draws — the mirror of `hide`. The style emits them hidden, so a
   * screen that does not name the view (the Map tab, the mini map, the spot picker) never
   * draws them: the Conditions view's flow arrows.
   */
  show?: string[];
}
/** A colour by token name. (T467) `shade`: a number token — the colour is drawn that far toward black (below 0) or white
 *  (above 0), `shadeHex`: a followed lake shoreline a shade off its fill (`outline.shade`, build-style). */
export type TokenRef = { token: string; shade?: string };
export type ColorMode =
  | { label: string; scale: "static"; color: TokenRef }
  | { label: string; scale: "categorical"; property: string; enum?: string;
      categories: Record<string, TokenRef>; missing?: TokenRef }
  | { label: string; scale: "continuous"; property: string;
      stops: [number, TokenRef][]; missing: TokenRef }
  /** (T1289) A step over a number the TILE carries (`field`, read with `get`): `color` below the first stop, each stop's
   *  colour from its value up; `upper: "inclusive"`, a value exactly on a stop takes the step below it. */
  | { label: string; scale: "steps"; field: string; upper?: "inclusive";
      color: TokenRef; stops: [number, TokenRef][]; missing: TokenRef }
  /** Categorical one step removed: feature-state holds a profile LABEL, the day says which labels are which member. */
  | { label: string; scale: "profile"; property: string; enum: string;
      categories: Record<string, TokenRef>; missing: TokenRef;
      /** Whose values it reads: provider `salmon` (T211) is the salmon channel's day, every other the status's. */
      data?: { provider: string; field?: string };
      /** (T937) the mode of this layer whose `no_access` labels also draw the no-access dots here (Salmon: Standard's). */
      accessFrom?: string };

/** (T211) THE CHANNEL A PROFILE MODE READS ITS DAY FROM: the Salmon colouring's own, else the day's status. */
type ProfileChannel = "status" | "salmon";
export function profileChannel(mode: ColorMode | undefined): ProfileChannel | null {
  if (mode?.scale !== "profile") return null;
  return mode.data?.provider === "salmon" ? "salmon" : "status";
}

/**
 * (T796 A6, owner 2026-11-16: "Closes the whole page") THE STATUS DAY WITH DFO'S FINFISH CLOSURES OVER IT. A DFO "Finfish
 * closure" closes ALL fishing on its stretch, trout included, so the Standard map paints the section closed, ahead of its
 * status profile `p`: by its salmon chain label (`sp`, the salmon channel's, on every tile the Map tab colours) in
 * `finfish` (@app/core `finfishDayLabels` — the live feed's when one is read, so it follows DFO's edits; the status
 * index answers for the build's day alone). Under a legend isolate that is not Closed (`isolateDay`) the same labels move
 * to `finfishNone`, the neutral grey, as a closed section's do. Absent (never an empty list) on a day with none: the
 * paint is then exactly the status day's.
 */
export type StatusDay = DayProfiles & { readonly finfish?: readonly string[]; readonly finfishNone?: readonly string[];
  /** (T1029 Q6) the class a legend tap shows alone (`isolateDay` moved every other class's labels to `none`), as a
   *  one-item list (the day's own shape): what greys a closed answer the day carries no label for — the rule book's
   *  closed half (`paint.ts` `bankHalfPaint`). Absent with no isolate. Not a label. */
  readonly alone?: readonly [string];
  /** (T2008) the labels, own or base this day, whose water is closed to anglers of an age (@app/core `ageClosedLabels`): the lakes the red
   *  stripes are drawn on. Each is in its class's set too. Absent on a day with none. */
  readonly aged?: readonly string[] };
/** The feature-state the salmon channel labels each section's chain in (`salmonInput`; the Salmon modes' `property`). */
export const SALMON_LABEL_KEY = "sp";

/** The finfish closures over a STATUS profile mode's day (`StatusDay`); null where the mode is another or there are none. */
export function finfishOver(mode: ColorMode | undefined, values: ChannelValues | null):
    { readonly closed: readonly string[]; readonly none: readonly string[] } | null {
  if (profileChannel(mode) !== "status") return null;
  const d = (values ?? NO_VALUES).status;
  const closed = d?.finfish ?? [], none = d?.finfishNone ?? [];
  return closed.length || none.length ? { closed, none } : null;
}

/** A section whose salmon chain label is one of `labels`, as a boolean expression. */
export const salmonLabelIn = (labels: readonly string[]): unknown =>
  ["in", ["coalesce", ["feature-state", SALMON_LABEL_KEY], ""], ["literal", [...labels]]];

/** The day's label sets a profile mode paints by (null: none installed). */
export function profileDay(mode: ColorMode | undefined, values: ChannelValues | null):
    Readonly<Record<string, readonly string[]>> | null {
  const ch = profileChannel(mode);
  return ch ? (values ?? NO_VALUES)[ch] : null;
}

/**
 * THE STANDING CHANNEL'S VALUES, in the ramp's units (percent; -1 the "measured, no baseline" sentinel; NaN or absent
 * where nothing speaks): one per standing class, in class order, and one per basin. What a feed refresh or a horizon
 * change replaces. The colouring engine writes them into feature-state `standing` (a section's from its class, as its
 * tile arrives; a basin's by its id), which the `standing` mode has always read — so the style never changes with them
 * (a data-driven paint change makes MapLibre 5.24 re-lay out every loaded tile; measured in the colour-latency README).
 */
export interface StandingValues {
  /** A class's value (its index is the section's class), NaN where nothing speaks — computed when first asked. */
  section(classIndex: number): number;
  readonly basins: Readonly<Record<string, number>>;
}

/**
 * WHAT EACH CHANNEL'S MODES READ FROM THE STYLE: the day's label sets (status) and the classes' standings (standing).
 * Null where the channel has nothing installed.
 */
export interface ChannelValues {
  status: StatusDay | null;
  standing: StandingValues | null;
  /** (T2151) the rivers' temperatures are in the labels (`temp`), nothing for the style: always null. */
  temp: null;
  /** The lake channels' values are their labels, so the style reads nothing here: the day the bands count from, */
  stocked: number | null;
  /** and how many lake sections the release's facts list — a record, not a colour. */
  survey: number | null;
  /** (T211) the Salmon colouring's day: which chain labels paint which salmon status (@app/core `salmonDayProfiles`). */
  salmon: SalmonDay | null;
  /** (T213) the bait ban / fly only day: which method labels are marked fly / bait (@app/core `methodDayProfiles`)
   *  — no colour of its own: the Standard map's gear edges (paint.ts `gearPaint`). */
  method: MethodDay | null;
  /** (T199) the run timing's section values are its labels (`rt`: the state for the species and pentad); (T261) what
   *  is here is the zoomed-out field's — each watershed group's state by its `basin_id` — and the key painted. */
  runs: { readonly key: string; readonly basins: Readonly<Record<string, "spawn" | "pass" | "off">> } | null;
  /** (T2192) what is known of a river on the Conditions map is in the labels (`kn`), nothing for the style: always null. */
  known: null;
  /** (T759) the issue stripe is in the labels (`gi`), nothing for the style: always null. */
  issue: null;
  /** (T1029) the one-bank cue is in the labels (`bk`, fixed for the release); its day is the salmon's: always null. */
  bank: null;
  /** (T1029 Q6) the rule book's closed halves are in the labels (`bb`, fixed for the release): always null. */
  half: null;
}
export const NO_VALUES: ChannelValues =
  { status: null, standing: null, temp: null, stocked: null, survey: null, salmon: null, method: null, runs: null, known: null, issue: null, bank: null, half: null };

/** A token is a colour, a number, or a dash pattern (an array of line-width multiples). */
export type Tokens = Record<string, string | number | number[]>;

export const MAP_STYLE = style as unknown as {
  version: number; sources: Record<string, unknown>; layers: { id: string }[];
};
export const STYLE_META = meta as unknown as {
  /** (T1438, T1439) source-layer -> the tile markers it carries (`lt`, `le`; tile-contract.json); applied by `markers.ts`. */
  markers: Record<string, ("lt" | "le")[]>;
  groups: LayerGroup[];
  views: MapView[];
  layerGroup: Record<string, string>;
  /** Generated edge id -> the fill whose colour mode it takes (`outline.follow`). */
  follows: Record<string, string>;
  highlightable: { id: string; featureIdProperty: string }[];
  colorModes: Record<string, Record<string, ColorMode>>;
  /** A plain token, or a ramp over a tile ATTRIBUTE (not feature-state). */
  /** layer id -> the tile property MapLibre must promote into `feature.id`. */
  featureIds: Record<string, string>;
  widths: Record<string, string | {
    token: string;
    /** The tile attribute the width is linear in — Strahler order, for streams. Absent
     *  for mode "zoom", where the width depends on nothing but the camera. */
    by?: string;
    /**
     * "linear": width = base + attr * slope        (streams, by Strahler order)
     * "sqrt":   width = clamp(base + k*sqrt(attr)) (lakes and areas, by area)
     * "zoom":   width = base                       (no attribute; the route through a lake)
     */
    mode?: "linear" | "sqrt" | "zoom";
    /** [zoom, base px, slope-or-k, max px for sqrt]. Scaled by the token. */
    ramp: [number, number, number, number?][];
    /** (T470) "linear": a closed section's width times this [[zoom, factor]] curve (1 at its last stop). */
    closed?: [number, number][];
    /** (T2192) "linear": a colour mode's own curve, and the [[zoom, factor]] of its heavier sections (`OWN_GAUGE`). */
    modes?: Record<string, { ramp: [number, number, number][]; heavier: [number, number][] }>;
    /** (T470) "sqrt": the outline times this [[zoom, factor]] curve, a closed water's excepted (1 at its last stop). */
    recede?: [number, number][];
  }>;
  /** (T470) layer id -> its order fade at mid zoom (`fadeByOrder`, the tuning knob; paint.ts `fadeByOrder`). */
  orderFades: Record<string, { by: string; classes: string[]; orders: number[]; stops: [number, number[]][] }>;
  opacities: Record<string, string>;
  dashes: Record<string, string>;
  /** layer id -> the halo behind its text: a paper token and a width in px. */
  labelHalos: Record<string, { color: string; width: number }>;
  /** layer id -> the colour its hatch is woven from, and how that weave is set. */
  patterns: Record<string, { token: string; ground: number; stripe: number; darken: number;
                             spacing: number; weight: number; cross: boolean }>;
  /** generated edge id -> a token for its line-opacity, when it should not be a hard edge. */
  /**
   * The zoom a layer takes while coloured a particular way — `{layer: {mode: minzoom}}`.
   *
   * Keyed on the MODE, not the view, because that is how the app switches: it renders one
   * view and sets each layer's colour mode. No layer declares one today: the rivers stand down
   * under the basin field through `field.covers` alone (T130 — the handover is one number, the
   * field's maxzoom, and a second copy here was the same number typed four more times).
   */
  minzoomByMode: Record<string, Record<string, number>>;
  /**
   * THE FIELD (the Conditions basins): drawn only in the modes `drawnIn`, and while drawn every layer in `covers` takes
   * `handover` (the field's own maxzoom) as its floor; otherwise the floor it maps to. One answer per zoom, nothing
   * drawn through it (owner 2026-10-22). null: no field.
   */
  field: { layer: string; handover: number; drawnIn: string[]; covers: Record<string, number>;
           /** Painted opaque: every colour pre-mixed on the `over` token at the `opacity` token. */
           solid?: { over: string; opacity: string } } | null;
  /** layer id -> [[zoom, factor]]: its opacity token times this curve. */
  opacityRamps: Record<string, [number, number][]>;
  edgeOpacities: Record<string, string>;
  /** (T1289) line layer id -> the tile attribute on which its stroke is not drawn (labels stay) */
  strokeOff?: Record<string, string>;
  /** (T1289) edge or fill layer id -> the mode and feature-state categories in which it is not drawn, from zoom `from` */
  edgeClears?: Record<string, { mode: string; property: string; values: string[]; from: number }>;
  /** (T1289) layer id -> the feature-state and values it is drawn on (opacity 0 on every other feature) */
  onlyWhere?: Record<string, { state: string; values: string[] }>;
  /** (T470) edge id -> [[zoom, factor]]: its outline opacity token times a zoom curve. */
  edgeOpacityRamps: Record<string, [number, number][]>;
  /** (T923) edge layer id -> tokens of its paint over satellite imagery (`outline.satellite`) */
  satelliteEdges?: Record<string, { color: string; width: string; ramp: [number, number][]; opacity: string }>;
  /** (T923) casing layers drawn over satellite only */
  satelliteOnly?: string[];
  themes: Record<string, Tokens>;
  /** Layers a view may switch that are added at runtime, not defined here. */
  runtimeLayers: string[];
  tokens: Record<string, { type: string; themeable: boolean }>;
  enums: Record<string, string[]>;
};

/**
 * Layers a view can switch that this file does not define.
 *
 * The gauge dots are drawn from a live feed, not from the atlas, so they have no
 * source-layer, no tile contract and no colour mode here — but a view still has to say
 * whether they are about flow or about water temperature. `runtime-style.ts` reads that
 * out of the same `modes` map as everything else; anything that walks the map and paints
 * by layer id has to step over them, or it asks for a colour mode that was never written.
 */
export const isRuntimeLayer = (layerId: string): boolean =>
  (STYLE_META.runtimeLayers ?? []).includes(layerId);

/**
 * THE LAYERS THAT TAKE `layerId`'s COLOUR MODE — a lake's outline takes the lake's.
 *
 * An app sets modes per layer and names the FILL (`lake: "status"`); the edge has to be set
 * with it, or the lake is filled by its status and ringed in plain water-blue (owner
 * 2026-10-20: "the outlines of lakes should match their reg color"). The list is the
 * style's (`follows`, from `outline.follow`), never the app's.
 */
export const followersOf = (layerId: string): string[] =>
  Object.entries(STYLE_META.follows ?? {}).filter(([, fill]) => fill === layerId).map(([edge]) => edge);

/**
 * The mode a follower takes when its fill is set to `mode`: the same one, or its own plain
 * where it has no such mode. Every followed mode is generated onto the edge, so the
 * fallback is a guard, not a path.
 */
export const followerMode = (follower: string, mode: string): string =>
  STYLE_META.colorModes[follower]?.[mode] ? mode : "plain";

/**
 * `modes` with every follower given its fill's mode — unless the caller named it outright.
 * For the first frame (`runtimeStyle`); the adapter's `setLayerMode` does the same per call.
 */
export function withFollowers(modes: Readonly<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = { ...modes };
  for (const [edge, fill] of Object.entries(STYLE_META.follows ?? {}))
    if (out[edge] === undefined && modes[fill] !== undefined) out[edge] = followerMode(edge, modes[fill]!);
  return out;
}

export const layerIds = (): string[] => MAP_STYLE.layers.map((l) => l.id);
/**
 * WHERE THE CONDITIONS FIELD HANDS OVER TO THE RIVERS — the ONE number (T130). It is the basin layer's maxzoom in
 * layers.source.json, emitted as `field.handover`; the style ends the field there and stands every covered layer down
 * below it (`covers`), and the app reads THIS for its camera bit and its taps. The tile builder's `BASIN_HANDOVER_Z`
 * (pipeline/deliver/tiles/layers.py) is held to the same number by tools/handover.test.ts. Nothing else may type it.
 */
export const FIELD_HANDOVER_Z: number = STYLE_META.field?.handover ?? 0;

export const toggleableGroups = (): LayerGroup[] => STYLE_META.groups.filter((g) => g.toggleable);

/**
 * Layers a view does not draw. The LIST lives in the style; the TRIGGER is the app's.
 *
 * Not keyed on the rendered view, deliberately. The app renders `view="plain"` and drives
 * everything by setting each layer's MODE — so a rule keyed on "the conditions view" is a
 * rule that never fires, which is exactly how `minzoomByView` sat dead until it was rekeyed
 * to `minzoomByMode`. The screen knows which tab it is on; it asks for the list by name.
 */
export const hiddenLayers = (viewId: string): readonly string[] =>
  STYLE_META.views.find((v) => v.id === viewId)?.hide ?? [];
/** Layers only this view draws (`MapView.show`). The list is the style's; the trigger, as with `hiddenLayers`, the app's. */
export const shownLayers = (viewId: string): readonly string[] =>
  STYLE_META.views.find((v) => v.id === viewId)?.show ?? [];
export const defaultView = (): MapView => {
  const v = STYLE_META.views.find((x) => x.default);
  if (!v) throw new Error("no default view");
  return v;
};

/** A theme by name, merged with a user's colour overrides. */
/** Every theme the generated style defines. The app must not hardcode this list. */
export const themeNames = (): string[] => Object.keys(STYLE_META.themes);

export function resolveTheme(name: string, overrides: Tokens = {}): Tokens {
  const base = STYLE_META.themes[name];
  if (!base) throw new Error(`unknown theme "${name}"`);
  for (const k of Object.keys(overrides)) {
    const def = STYLE_META.tokens[k];
    if (!def) throw new Error(`unknown token "${k}"`);
    if (!def.themeable) throw new Error(`token "${k}" is not themeable`);
  }
  return { ...base, ...overrides };
}

/**
 * (T467) `#rrggbb` (or `#rgb`) mixed `k` of the way toward black (k < 0) or white (k > 0), per sRGB channel, `#RRGGBB`.
 * Anything else — a colour that is not hex, a `k` outside [-1, 1] — THROWS, naming it (no silent fallback: a shoreline
 * that lost its shade would draw as the solid sheet this exists to end).
 */
export function shadeHex(hex: string, k: number): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`shadeHex: ${hex} is not a #rgb / #rrggbb colour`);
  if (!(k >= -1 && k <= 1)) throw new Error(`shadeHex: shade ${k} is not in [-1, 1]`);
  const h = m[1]!.length === 3 ? m[1]!.split("").map((c) => c + c).join("") : m[1]!;
  const to = k < 0 ? 0 : 255, a = Math.abs(k);
  return "#" + [0, 2, 4].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - a) + to * a)
    .toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** (T1289) How far below itself an inclusive `steps` mode reads its value: under the data's own precision (0.1 mm). */
export const STEP_INCLUSIVE_M = 0.001;

/**
 * The MapLibre paint expression for one layer under one colour mode, with tokens
 * resolved. Categorical and continuous modes read from FEATURE-STATE, so switching
 * view or theme never refetches a tile.
 */
export function colorExpression(layerId: string, modeName: string, t: Tokens,
                                values: ChannelValues | null = NO_VALUES): unknown {
  const mode = STYLE_META.colorModes[layerId]?.[modeName];
  if (!mode) throw new Error(`layer "${layerId}" has no colour mode "${modeName}"`);
  const val = (r: TokenRef) => (r.shade === undefined ? t[r.token] : shadeHex(String(t[r.token]), Number(t[r.shade])));
  const day = profileDay(mode, values);

  if (mode.scale === "static") return val(mode.color);

  if (mode.scale === "steps") {
    /*
     * (T1289) THE DEPTH BANDS' COLOUR: fixed by the tile's own number, so it is in the style and never in feature-state
     * (no channel, no relabel, the same on both renderers). MapLibre's `step` takes a stop's colour from the stop up; an
     * inclusive upper edge reads the value a hair below itself (depths are kept to 0.1 mm, `placed_contours.DEPTH_DECIMALS`,
     * so 0.001 m moves no real value across a stop and moves 5.0 into 0-5).
     */
    const get = ["get", mode.field];
    const step: unknown[] = ["step", mode.upper === "inclusive" ? ["-", get, STEP_INCLUSIVE_M] : get, val(mode.color)];
    for (const [at, ref] of mode.stops) step.push(at, val(ref));
    // a feature without its number (a defect of the tiles) is no depth: `missing`, never the shallowest step
    return ["case", ["!=", ["typeof", get], "number"], val(mode.missing), step];
  }

  if (mode.scale === "profile") {
    /*
     * THE DAY, IN THE STYLE (colour-latency AP). One match over the profile labels the day places — the sets come from
     * @app/core `dayProfiles`, never worked out here (AGENTS 23). A label in no set, or no label at all, is `missing`.
     * `coalesce` to "" so a feature with no state yet is a string like every label (a match takes one label type —
     * the reason the labels are strings, which Android's paint needs anyway). Empty sets are left out: MapLibre refuses
     * an empty label list. With no day there is nothing to place, so every feature is `missing` — and `paintFor` never
     * gets that far, it paints the plain mode instead.
     */
    if (day === null) return val(mode.missing);
    const out: unknown[] = ["match", ["coalesce", ["feature-state", mode.property], ""]];
    for (const [member, ref] of Object.entries(mode.categories)) {
      const labels = day[member] as readonly string[] | undefined;
      if (labels === undefined) throw new Error(`profile mode "${modeName}" colours "${member}", which no day places`);
      if (labels.length) out.push([...labels], val(ref));
    }
    out.push(val(mode.missing));           // `none` (tidal, outside B.C.) and every unplaced label
    const plain = out.length > 3 ? out : val(mode.missing);
    // (T937) NO PUBLIC ACCESS reads the same colour on every colouring: where this mode takes its access from another
    // (`accessFrom`, Salmon), the status day's no_access sections wear that mode's no_access colour, ahead of the day
    const from = mode.accessFrom ? STYLE_META.colorModes[layerId]?.[mode.accessFrom] : undefined;
    const noAccess = from && "categories" in from ? from.categories["no_access"] : undefined;
    const naLabels = values?.status?.no_access ?? [];
    // a DFO finfish closure holds the grey off, as on Standard: all fishing is closed there, and the section reads closed
    const finAway = from && "property" in from ? finfishOver(from, values) : null;
    const noAccessIs = ["in", ["coalesce", ["feature-state", from && "property" in from ? from.property : ""], ""], ["literal", [...naLabels]]];
    const byDay = from && "property" in from && noAccess && naLabels.length
      ? ["case", finAway ? ["all", noAccessIs, ["!", salmonLabelIn([...finAway.closed, ...finAway.none])]] : noAccessIs, val(noAccess), plain]
      : plain;
    // (T796 A6) DFO's finfish closures, ahead of the day's profile: closed (or, isolated away, `missing`) by the chain
    const fin = finfishOver(mode, values);
    if (!fin) return byDay;
    const closed = mode.categories["closed"];
    if (!closed) throw new Error(`profile mode "${modeName}" has no closed colour for a finfish closure`);
    return ["case", ...(fin.closed.length ? [salmonLabelIn(fin.closed), val(closed)] : []),
            ...(fin.none.length ? [salmonLabelIn(fin.none), val(mode.missing)] : []), byDay];
  }

  const read = ["feature-state", mode.property];
  if (mode.scale === "categorical") {
    const out: unknown[] = ["match", read];
    for (const [k, ref] of Object.entries(mode.categories)) out.push(k, val(ref));
    const fallback = mode.missing ?? mode.categories["unknown"];
    if (!fallback) throw new Error(`categorical mode "${modeName}" has no fallback colour`);
    out.push(val(fallback));
    return out;
  }
  // (T832) anything but a number is `missing`: no state, and the cleared sentinel (`sections.ts` `CLEARED`) a phone writes
  // in place of null (iOS's bridge drops a null-valued key)
  const out: unknown[] = ["case", ["!=", ["typeof", read], "number"], val(mode.missing),
                          ["interpolate", ["linear"], read]];
  const interp = out[3] as unknown[];
  for (const [at, ref] of mode.stops) interp.push(at, val(ref));
  return out;
}

/**
 * (T940, owner 2026-11-22: "Yes, use the proposed set (Recommended)") THE STATUS COLOURS OVER SATELLITE IMAGERY: one set for
 * photographs, the same in light and dark; cvd has its own (`color.imagery.status.*`; owner 2026-11-23). Each status token, and the salmon colours that are those
 * statuses, is swapped for its satellite token; the drawn map keeps its own. The ONE swap the painter and the legend share.
 */
const IMAGERY_SWAP: Readonly<Record<string, string>> = {
  "color.status.open": "color.imagery.status.open", "color.status.restricted": "color.imagery.status.restricted",
  "color.status.closed": "color.imagery.status.closed", "color.status.own": "color.imagery.status.own",
  "color.status.base": "color.imagery.status.base", "color.status.no_access": "color.imagery.status.no_access",
  "color.salmon.open": "color.imagery.status.open", "color.salmon.open-area": "color.imagery.status.open", "color.salmon.release": "color.imagery.status.restricted",
  "color.salmon.closed": "color.imagery.status.closed", "color.salmon.check": "color.imagery.status.own",
  // (T2151) and the rivers' temperatures: a dark purple line is lost on a photograph's forest
  ...Object.fromEntries(TEMP_STEPS.map(([s]) => [tempStepToken(s), `color.imagery.temp.${s}`])),
};
/**
 * THE LAYERS THE SATELLITE SET APPLIES TO: water lines and water fills only (owner 2026-11-22 approved line colours; land
 * closure areas — parks, reserves, no-access land, sign zones — keep their theme's colours). A guard test holds that every
 * layer coloured by `color.status.own` / `base` (a water's statuses) is listed, so a new water layer cannot be missed.
 */
export const IMAGERY_WATER_LAYERS: ReadonlySet<string> = new Set(
  ["stream", "stream__arrows", "lake", "lake__edge", "lake_flowing", "wetland_flowing"]);
/** `t` with the status colours as they are over satellite imagery. (T467) And the lake's shoreline UNSHADED there: over a
 *  photograph the lake's fill fades and its outline is the status line itself, in the satellite set's own colour (T940). */
export function onImageryTokens(t: Tokens): Tokens {
  const out: Tokens = { ...t };
  for (const [from, to] of Object.entries(IMAGERY_SWAP)) {
    if (t[to] === undefined) throw new Error(`satellite: token ${to} missing from the theme`);
    out[from] = t[to]!;
  }
  if (t["shade.lake.edge"] === undefined) throw new Error("satellite: token shade.lake.edge missing from the theme");
  out["shade.lake.edge"] = 0;
  return out;
}

/**
 * THE COLOUR OF A WATER'S STATUS in one theme — the ONE resolver every surface uses (a search
 * row, the list of water near a town, and the map's status colouring when regulations return).
 * The status and its token are decided in @app/core (`WATER_STATUS`); the hex is the map's.
 */
/** (T211) The colour the Salmon colouring paints a salmon status in one theme — its legend swatch. */
export function salmonStatusColour(theme: string, status: SalmonMapStatus, satellite = false): string {
  const t = resolveTheme(theme);
  const hex = (satellite ? onImageryTokens(t) : t)[`color.salmon.${status}`];
  if (typeof hex !== "string") throw new Error(`theme "${theme}" cannot paint salmon ${status}`);
  return hex;
}

/** (T887) The keep line's casing in one theme (option B: an ink edge round a bright keep), or null where it has none. */
export function salmonCasingColour(theme: string): string | null {
  const t = resolveTheme(theme);
  const px = Number(t["width.salmon.casing"] ?? 0), hex = t["color.salmon.casing"];
  return px > 0 && typeof hex === "string" ? hex : null;
}

/** (T199) The colour the Run timing mode paints a run state (or no run: `none`) in one theme — its legend swatch. */
export function runStateColour(theme: string, state: "spawn" | "pass" | "off" | "none"): string {
  const hex = resolveTheme(theme)[`color.run.${state}`];
  if (typeof hex !== "string") throw new Error(`theme "${theme}" cannot paint run ${state}`);
  return hex;
}

/** (T213) The ink the Standard map's gear marks (fly only, bait ban) are drawn in, in one theme — the legend's swatch. */
export function gearEdgeColour(theme: string): string {
  const hex = resolveTheme(theme)["color.gear.edge"];
  if (typeof hex !== "string") throw new Error(`theme "${theme}" has no gear edge`);
  return hex;
}

/** (T1208) The region boundary's grey and its dash-dot (in line widths) in one theme — the Map key draws the line the map does. */
export function regionEdgeStyle(theme: string): { colour: string; dash: readonly number[] } {
  const t = resolveTheme(theme);
  const colour = t["color.region.line"], dash = t["dash.region"];
  if (typeof colour !== "string" || !Array.isArray(dash)) throw new Error(`theme "${theme}" has no region boundary`);
  return { colour, dash: dash as number[] };
}

/** (T377) Closed's stripe (its cue besides colour) in one theme — the legend's swatch draws it on the Closed line. */
export function closedCueColour(theme: string): string {
  const hex = resolveTheme(theme)["color.cue.closed"];
  if (typeof hex !== "string") throw new Error(`theme "${theme}" has no closed cue`);
  return hex;
}

/** (T759) The issue stripe's ink and the paper under it in one theme — the legend's swatch draws them on a line. */
export function issueStripeColours(theme: string): { stripe: string; casing: string } {
  const t = resolveTheme(theme);
  const stripe = t["color.issue.stripe"], casing = t["color.issue.casing"];
  if (typeof stripe !== "string" || typeof casing !== "string") throw new Error(`theme "${theme}" has no issue stripe`);
  return { stripe, casing };
}

/** (T636) A gauge dot that reports only the other quantity, in one theme: its grey fill and its ring — the legend's swatch. */
export function gaugeOnlyColours(theme: string): { fill: string; ring: string } {
  const t = resolveTheme(theme);
  const fill = t["color.water.ungauged"], ring = t["color.gauge.only"];
  if (typeof fill !== "string" || typeof ring !== "string") throw new Error(`theme "${theme}" has no gauge-only ring`);
  return { fill, ring };
}

/** (T248) The fill and edge the map paints tidal water with in one theme — the Help page's swatch for it. */
export function tidalColours(theme: string): { fill: string; edge: string } {
  const t = resolveTheme(theme);
  const fill = t["color.tidal.fill"], edge = t["color.tidal.edge"];
  if (typeof fill !== "string" || typeof edge !== "string") throw new Error(`theme "${theme}" has no tidal water colours`);
  return { fill, edge };
}

/** (T292) The fill and dashed edge the map paints not-fishing water with in one theme — the legend's and Help page's swatch. */
export function notFishingColours(theme: string): { fill: string; edge: string } {
  const t = resolveTheme(theme);
  const fill = t["color.notfishing.fill"], edge = t["color.notfishing.edge"];
  if (typeof fill !== "string" || typeof edge !== "string") throw new Error(`theme "${theme}" has no not-fishing colours`);
  return { fill, edge };
}

export function waterStatusColour(theme: string, status: WaterStatus, satellite = false): string {
  const t = resolveTheme(theme);
  const hex = (satellite ? onImageryTokens(t) : t)[WATER_STATUS[status].token];
  if (typeof hex !== "string") throw new Error(`theme "${theme}" cannot paint ${status}`);
  return hex;
}

/** THE COLOUR OF A TEMPERATURE STEP in one theme (T83, T2151): the river's line, the gauge's dot and the key's swatch; `satellite`: over imagery. */
export function tempStepColour(theme: string, step: TempStep, satellite = false): string {
  const t = resolveTheme(theme), hex = (satellite ? onImageryTokens(t) : t)[tempStepToken(step)];
  if (typeof hex !== "string") throw new Error(`theme "${theme}" cannot paint the ${step} temperature step`);
  return hex;
}
