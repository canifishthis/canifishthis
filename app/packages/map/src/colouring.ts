/**
 * THE MAP'S COLOURING ENGINE — ONE, for every colouring that reads a release's data (colour-latency AP, generalised;
 * owner 2026-10-21: "the painting for regulations is way faster now ... we need to do the same painting speed up for the
 * conditions map too", and "it should be a single pathway ideally").
 *
 * Every data-driven colouring splits the same way: what is FIXED for the release is a LABEL on each section, set the
 * moment its tile arrives, synchronously, before the tile's first frame — no `idle`, no React round trip. A CHANNEL is
 * one such colouring:
 *
 *   status     label `p`: the section's day-PROFILE (@app/core `profileLabel`). What changes — the DAY — lives in the
 *              style (`dayProfiles`, ~115 labels): a day change is one paint property and no per-section call.
 *   standing   label `standing`: the section's value, read off its standing CLASS (@app/data `StandingClasses.classOf`:
 *              a donor panel at one target area, or a lake's own station — fixed for the release) in the class table
 *              (`classStandings`: one value per class for the live feed at the chosen horizon). What changes — the
 *              table, 18.5k classes — does NOT go in the style: MapLibre 5.24 re-lays out every loaded tile on any
 *              data-driven paint change, and with a table that size it cost 300 ms of long tasks per horizon change on
 *              the phone profile (measured, colour-latency README "Conditions"). A new table instead RELABELS the tiles
 *              already loaded (feature-state only: no reload) and is read by every tile that loads after. The basins'
 *              values go on the basins by id (`setChannel`), 190 states.
 *   survey     label `survey`: a lake's survey state (`sheet` / `digitised`), and
 *   stocked    label `stocked`: its `stock_recency` band for today — both from the release's lake facts (@app/core
 *              `LakeFacts`, the file `lakes`), the Depth and Stocked modes' values (owner 2026-10-21: the lake modes go
 *              through the same pathway, and nothing about them is in the tiles). The values ARE the labels: a new
 *              release relabels, a new day relabels the stocked bands; neither touches the style.
 *
 * The engine owns, for every channel alike: labelling a tile (one feature-state call per section, carrying every
 * channel's label it lacks), the de-dupe (a bitset per channel and source-layer), the release-swap / withdraw sequence,
 * putting back what a clear took that was not ours, and the proven-pair gate (no input, no label). Nothing here knows
 * what a status or a standing is — the labels and values are core's and data's; the colours are the style's.
 *
 * Platform-free on purpose: the renderer hands in each tile's ids per source-layer and a target that sets state, so
 * every sequence is tested as plain code (`colouring.test.ts`), not through a browser.
 *
 * ONE PATH ON BOTH PLATFORMS (T74 removed the native "status" mode and its pushed data). The map hands the engine each
 * tile's section ids as the tile arrives: the web from GL JS's `sourcedata` (`web/tileIds.ts`), the phone from the
 * patched binding's per-tile event (`native/useColouring.ts`, deps.md). Only how a channel's style-borne values reach
 * the style differs: a paint call on the web, a layer write on the phone (`nativeStyle`'s `values`, `native/stylePatch.ts`).
 */
import { ageClosedLabels, readingDayOf, dayProfiles, finfishDayLabels, isolateDay, methodDayProfiles, methodLabel, profileLabel, salmonBankLabels, salmonDayIndex,
         salmonDayProfiles, salmonLabel, statuslessProfiles, stockRecency, type LakeFacts, type SalmonMapStatus, type WaterStatus, type MethodFacts, type RunTimingFacts, type SalmonFacts,
         type StatusIndex, type TempStep } from "@app/core";
import type { ChannelValues, MapAdapter, MapHandle } from "./contract";
import { SALMON_LABEL_KEY, type StandingValues, type StatusDay, type Tokens } from "./style";
import { perSectionLayers, spreadSections, unsetValue, type PerSectionLayer } from "./sections";

/** The day's status as the map is told it — given ONLY on a proven pair, with an index that passed its digest checks. */
export interface ProfileStatus {
  readonly index: StatusIndex;
  readonly day: Date;
  /** (T377) the class the legend's tap shows alone (@app/core `isolateDay`); absent or null, every class */
  readonly only?: WaterStatus | null;
}

/**
 * The Conditions map's standings as the map is told them — ONLY on a proven pair. `labels` is the release's static
 * half (each section's class, fixed for the release); `values` the changing half (each class's standing for the live
 * feed at the chosen horizon, computed from THESE labels), or null while the feed has not answered.
 */
export interface StandingFeed {
  readonly labels: { classOf(section: number): number | null };
  readonly values: StandingValues | null;
}

/**
 * (T2151) The rivers' own water temperature as the map is told it, ONLY on a proven pair: each section's class (its own gauges, fixed for
 * the release) and each class's step now, or null while the feed has not answered.
 */
export interface TemperatureFeed {
  readonly labels: { classOf(section: number): number | null };
  readonly steps: readonly (TempStep | null)[] | null;
}

/**
 * The lake modes' values as the map is told them — ONLY on a proven pair: the release's lake facts (per lake section,
 * surveyed and last stocked; @app/core `LakeFacts`) and TODAY as a day number (days since 1900-01-01, `dayNumber`), which
 * the stocked bands are counted from.
 */
export interface LakeFeed {
  readonly facts: LakeFacts;
  readonly day: number;
}

/** The colourings that label sections: one per question a release's data answers on the map. */
export type Channel = "status" | "standing" | "temp" | "stocked" | "survey" | "salmon" | "method" | "runs" | "known" | "issue" | "bank" | "half";

/**
 * (T211) THE SALMON COLOURING as the map is told it — ONLY on a proven pair: the release's DFO salmon (each section's
 * chain, fixed for the release) and the day. Handed over on the Map tab whether or not Salmon is the chosen colouring, so
 * the chain labels are on every tile before the toggle: Standard ⇄ Salmon is then one paint change per layer.
 */
export interface SalmonFeed {
  readonly facts: SalmonFacts;
  readonly day: Date;
  /** (T377) the salmon class the legend's tap shows alone; absent or null, every class */
  readonly only?: SalmonMapStatus | null;
}

/** (T1671) The label of a section the salmon file has no answer for: in no day's set, so it is painted as "not asked". */
const NO_SALMON = "x";
/** One identity per pair of facts and index: another object is another labelling (`Labelling.of`). */
const SALMON_OF = new WeakMap<SalmonFacts, WeakMap<StatusIndex, object>>();
function salmonLabelling(f: SalmonFacts, index: StatusIndex | null): Labelling {
  if (!index) return { key: SALMON_LABEL_KEY, of: f, label: (id) => salmonLabel(f, id) };
  let by = SALMON_OF.get(f);
  if (!by) SALMON_OF.set(f, by = new WeakMap());
  let of = by.get(index);
  if (!of) by.set(index, of = {});
  const away = statuslessProfiles(index);
  return { key: SALMON_LABEL_KEY, of, label: (id) => (away.has(index.profileOf(id) ?? -1) ? NO_SALMON : salmonLabel(f, id)) };
}

/**
 * The salmon channel: chain labels in feature-state `sp`, the day in the style (`salmonDayProfiles`) — status's shape.
 * (T1671) `status`: the Map tab's status index. Tidal water and water outside B.C. have no colour on the Rules map, and none
 * here: "every water DFO does not list is closed" is about fresh water in B.C., and Nitinat Lake read "Closed" all year.
 */
export function salmonInput(s: SalmonFeed, status?: Pick<ProfileStatus, "index"> | null): ChannelInput {
  const f = s.facts;
  return {
    labels: salmonLabelling(f, status?.index ?? null),
    valuesKey: `${salmonDayIndex(s.day)}:${s.only ?? ""}`,
    values: () => isolateDay(salmonDayProfiles(f, s.day), s.only ?? null),
  };
}

/**
 * (T1029, look B, owner 2026-11-24) THE ONE-BANK CUE, from the salmon feed: each section a DFO place for one bank stands
 * beside wears "<side><bank chain>" ("Ls42": @app/core `salmonBankLabels`) in feature-state `bk`, fixed for the facts;
 * the style (`paint.ts` `bankHalfPaint` / `bankCuePaint`) paints that half in the bank chain's answer on the salmon day,
 * so a new day is the salmon channel's paint change and no call here. Null where the facts carry no `bk` (a release
 * before T1029): nothing is labelled and no cue is drawn.
 */
export function bankInput(s: SalmonFeed): ChannelInput | null {
  const banks = salmonBankLabels(s.facts);
  if (!banks.size) return null;
  return {
    labels: { key: "bk", of: banks, label: (id) => banks.get(id) },
    valuesKey: "bank",
    values: () => null,
  };
}

/**
 * (T1029 Q6) THE RULE BOOK'S ONE-HALF CLOSURES as the map is told them (`MapProps.halves`): per section, the side of the
 * drawn line its closed half is on ("L" / "R": @app/core `bookHalves`, from the salmon HEAD's `bs` — never the slices,
 * which the web reads only on the first Salmon press, and the Standard map is where these are drawn). Fixed for the
 * release. Each such section wears it in feature-state `bb`; the Standard map's paint (`paint.ts` `bankHalfPaint`)
 * draws it. Its own key beside the one-bank `bk`: a section may carry both, and each colouring reads only its own.
 */
export interface HalvesFeed {
  readonly halves: ReadonlyMap<number, "L" | "R">;
}

/** (T1801) THE CLOSED PARTS OF LAKES as the map is told them (`MapProps.closedParts`), from the salmon HEAD's `lp`: no channel (a
 *  shape over the lake, never a section's colour), drawn by `salmon-circles.ts` on the Standard map's day. */
export interface ClosedPartsFeed {
  readonly parts: SalmonFacts["payload"]["lp"];
}

/** The half channel: "L" / "R" in feature-state `bb` on each section with a closed half; nothing elsewhere. */
export function halfInput(s: HalvesFeed): ChannelInput {
  const halves = s.halves;
  return {
    labels: { key: "bb", of: halves, label: (id) => halves.get(id) },
    valuesKey: "half",
    values: () => null,
  };
}

/**
 * (T213) THE GEAR MARKS as the map is told them — ONLY on a proven pair: the release's method file (each section's
 * day-profile, fixed for the release) and the day. No colouring of its own (owner 2026-10-28): the Standard map's bait
 * ban / fly only edges (`paint.ts` `gearPaint`), hidden where the status day closes a section.
 */
export interface MethodFeed {
  readonly facts: MethodFacts;
  readonly day: Date;
}

/** The method channel: profile labels in feature-state `gm`, the day in the style (`methodDayProfiles`). */
export function methodInput(s: MethodFeed): ChannelInput {
  const f = s.facts;
  return {
    labels: { key: "gm", of: f, label: (id) => methodLabel(f, id) },
    valuesKey: readingDayOf(s.day),
    values: () => methodDayProfiles(f, s.day),
  };
}

/**
 * (T759) THE ISSUE STRIPE as the map is told it: the sections of every water with a shown DFO issue (a rule the feed could
 * not place; the river page's banner). Labels only (feature-state `gi`, "1"); the style (`paint.ts` `issuePaint`) draws it
 * in the Salmon view alone and reads no values.
 */
export interface IssueFeed {
  readonly sections: ReadonlySet<number>;
}

/** The issue channel: "1" in feature-state `gi` on every section of an issue water; nothing elsewhere. */
export function issueInput(s: IssueFeed): ChannelInput {
  return {
    labels: { key: "gi", of: s.sections, label: (id) => (s.sections.has(id) ? "1" : undefined) },
    valuesKey: "issue",
    values: () => null,
  };
}

/**
 * (T2192) WHAT IS KNOWN OF A RIVER as the Conditions map is told it, ONLY on a proven pair: a sum of `KNOWN` (paint.ts) per section, 0 for
 * nothing. `of`: whose answers these are (another object is another labelling); `key`: what they were asked with (the day).
 */
export interface KnownFeed {
  readonly of: object;
  readonly key: unknown;
  at(section: number): number;
}

/** The known channel: the sum in feature-state `kn`. The values are the labels: another day relabels, and a section with nothing now is cleared. */
export function knownInput(s: KnownFeed): ChannelInput {
  return { labels: { key: "kn", of: s.of, label: (id) => s.at(id) || null }, valuesKey: s.key, relabels: true, values: () => null };
}

/**
 * (T199) THE RUN TIMING as the map is told it — ONLY on a proven pair whose tiles are the atlas the paint index was
 * bound to: the run-timing feed's facts, the species slots chosen (T261: several at once) and the pentad (0..72, the
 * Runs tab's date slider).
 */
export interface RunsFeed {
  readonly facts: RunTimingFacts;
  readonly slots: readonly number[];
  readonly pentad: number;
}

/** The runs feed's identity for an effect's deps: the slots and the pentad painted. */
export const runsKeyOf = (r: RunsFeed | null | undefined): string => (r ? `${r.slots.join(",")}:${r.pentad}` : "");

/**
 * The runs channel: each section's state for the slots and pentad in feature-state `rt` (`spawn` / `pass` / `off`; no
 * run recorded: no key). THE VALUES ARE THE LABELS (the lake modes' shape): a species or pentad change relabels the
 * loaded tiles, and the style never changes. (T261) Its values are the zoomed-out field's: each watershed group's
 * state, set on the basin by its id as the standing field's are.
 */
export function runsInput(r: RunsFeed): ChannelInput {
  const f = r.facts, slots = r.slots, pentad = r.pentad;
  const key = runsKeyOf(r);
  return {
    // a section with no run of any species never wears the key; one with other species' runs is cleared (a relabel)
    labels: { key: "rt", of: f, label: (id) => f.state(id, slots, pentad) ?? (f.has(id) ? null : undefined) },
    valuesKey: key,
    relabels: true,
    values: () => ({ key, basins: f.basins(slots, pentad) }),
  };
}

/**
 * What a channel labels a section with. `of` is the labelling's identity (the index, the classes): another object is
 * another labelling, and every label of the old one is wrong, not merely stale. `label` answers `undefined` for a
 * section the channel says nothing about (it gets no key), and may answer `null` to clear a value it had.
 */
export interface Labelling {
  readonly key: string;
  readonly of: object;
  label(section: number): string | number | null | undefined;
}

/**
 * One channel's input: its labelling, and its values (`valuesKey` says when they changed). `relabels`: the values are
 * IN the labels (standing), so new values relabel the loaded tiles; otherwise they are in the style (status).
 */
export interface ChannelInput {
  readonly labels: Labelling;
  readonly valuesKey: unknown;
  readonly relabels?: boolean;
  values(): ChannelValues[Channel];
}

/**
 * The status channel from what the Map tab is told: profile labels, the day in the style. (T796 A6) With the salmon the
 * Map tab hands over (`salmon`, whatever the Standard / Salmon toggle says), the day's DFO finfish closures go over it
 * (`StatusDay`): the chains closed to all fishing that day paint closed, by the `sp` label the salmon channel puts on
 * every tile — or, under a legend isolate other than Closed, the neutral grey a closed section takes. None that day (or
 * no salmon): the values and the paint are exactly the status day's.
 */
export function statusInput(s: ProfileStatus, salmon?: SalmonFeed | null): ChannelInput {
  const index = s.index, only = s.only ?? null;
  const fin = salmon ? finfishDayLabels(salmon.facts, s.day) : [];
  const shown = only === null || only === "closed";
  return {
    labels: { key: "p", of: index, label: (id) => profileLabel(index, id) },
    valuesKey: `${readingDayOf(s.day)}:${only ?? ""}${fin.length ? `:${fin.join(",")}` : ""}`,
    values: (): StatusDay => {
      const base = dayProfiles(index, s.day), day = isolateDay(base, only);
      // (T1029 Q6) the isolate, said (`isolateDay` hands back a new day only when it isolated): for the book's closed
      // halves, which no day label carries
      const away = only !== null && day !== base ? { alone: [only] as const } : {};
      // (T2008) never on a water closed to everyone, nor on one a legend tap has greyed: those labels are in no open class now
      const open = new Set([...day.own, ...day.base]), ages = ageClosedLabels(index, s.day).filter((l) => open.has(l));
      const aged = ages.length ? { aged: ages } : {};
      return fin.length ? { ...day, ...away, ...aged, ...(shown ? { finfish: fin } : { finfishNone: fin }) } : { ...day, ...away, ...aged };
    },
  };
}

/**
 * The standing channel from what the Conditions tab is told: each section's value through its class, in feature-state
 * `standing` — the key the `standing` mode has always read, so both renderers paint it with one style. A section with
 * no class is never labelled (unmeasured, as before); a class with nothing to say today is `null`, so a value it had
 * is cleared; no values yet labels nothing.
 */
export function standingInput(s: StandingFeed): ChannelInput {
  const classes = s.labels, v = s.values;
  return {
    labels: {
      key: "standing", of: classes,
      label: (id) => {
        if (!v) return undefined;
        const k = classes.classOf(id);
        if (k === null) return undefined;
        const x = v.section(k);
        return Number.isFinite(x) ? x : null;
      },
    },
    valuesKey: v,
    relabels: true,
    values: () => v,
  };
}

/**
 * (T2151) The temperature channel: a river section's step in feature-state `temp`, the key the `temperature` mode reads. ITS OWN KEY, never
 * `standing`: a flow value still on a section while the temperatures are read would be painted as one. A section with no gauge on its water
 * gets no key (`missing`, the ungauged grey); a gauge gone silent clears it.
 */
export function temperatureInput(s: TemperatureFeed): ChannelInput {
  const classes = s.labels, steps = s.steps;
  return {
    labels: {
      key: "temp", of: classes,
      label: (id) => {
        const k = steps === null ? null : classes.classOf(id);
        return k === null ? undefined : steps![k] ?? null;
      },
    },
    valuesKey: steps,
    relabels: true,
    values: () => null,
  };
}

/**
 * The Depth mode's channel: each lake's survey state in feature-state `survey` (the key the `surveyed` mode has always
 * read) — `sheet` or `digitised`; a lake never surveyed gets no key (the mode's `missing`, plain water). Fixed for the
 * release: the values ARE the labels, so nothing goes in the style.
 */
export function surveyInput(l: LakeFeed): ChannelInput {
  const f = l.facts;
  return {
    labels: { key: "survey", of: f, label: (id) => f.survey(id) ?? undefined },
    valuesKey: f,
    values: () => f.sections,
  };
}

/**
 * The Stocked mode's channel: each lake's `stock_recency` band in feature-state `stocked` (the key the `stocked` mode has
 * always read), counted from the day. A new DAY relabels the loaded lakes (a band may move on); a lake never stocked
 * gets no key (the mode's `missing`, which is the `never` colour).
 */
export function stockedInput(l: LakeFeed): ChannelInput {
  const f = l.facts, day = l.day;
  return {
    labels: { key: "stocked", of: f, label: (id) => stockRecency(f.stockedDay(id), day) ?? undefined },
    valuesKey: day,
    relabels: true,
    values: () => day,
  };
}

/**
 * The source-layers whose sections wear labels: the per-section ones (`perSectionLayers`, T124). Feature-state is per
 * source-layer, so a stream's polygon (`lake_flowing`, `wetland_flowing`) reads the label set on `lake` / `wetland`.
 */
export const LABEL_SOURCE_LAYERS = perSectionLayers();
export type LabelSourceLayer = PerSectionLayer;

/** A tile's section ids, by source-layer. */
export type TileSections = Partial<Record<LabelSourceLayer, ArrayLike<number>>>;

/** What the colouring asks of a renderer: per-SOURCE-LAYER state, which is how MapLibre keys it. */
export interface LabelTarget {
  setState(sourceLayer: LabelSourceLayer, id: number, state: Record<string, unknown>): void;
  /** Drop EVERY state on a source-layer — every channel's label, `selected`, any pushed data, all of it. */
  clearAll(sourceLayer: LabelSourceLayer): void;
}

/** What the renderer gives back after a clear: the tiles it holds, and the non-colour state to put back. */
export interface TileRenderer {
  /** Every tile the map holds now — in view and cached — so a new labelling colours what is already loaded. */
  loaded(): Iterable<TileSections>;
  /** Re-apply what a clear took that was not ours: the selected highlight, and the active mode's pushed data. */
  restore(): void;
}

/**
 * Which ids already wear a channel's current label, as one bit per handle and source-layer — about 245 KB per layer
 * at 1.96M handles, where a Set of numbers would be tens of MB (verifier).
 */
class Seen {
  private bits = new Uint8Array(0);
  has(id: number): boolean {
    return (id >> 3) < this.bits.length && (this.bits[id >> 3]! & (1 << (id & 7))) !== 0;
  }
  add(id: number): void {
    if ((id >> 3) >= this.bits.length) {
      const grown = new Uint8Array(Math.max((id >> 3) + 1, this.bits.length * 2, 1024));
      grown.set(this.bits);
      this.bits = grown;
    }
    this.bits[id >> 3]! |= 1 << (id & 7);
  }
}

interface Installed {
  labels: Labelling;
  values: ChannelInput["values"];
  valuesKey: unknown;
  seen: Map<LabelSourceLayer, Seen>;
  /** Any of this channel's labels set since the last clear — only then does withdrawing it need a clear. */
  dirty: boolean;
}

export class Colouring {
  /** The installed channels, in a fixed order so a tile's state object is built the same way every time. */
  private channels = new Map<Channel, Installed>();
  /** (T2149) Channels put aside by a look that does not draw them: their labels are still on the map (`park`). */
  private parked = new Map<Channel, Installed>();
  /** Feature-state calls made, for the record (the study's "work per pan"). */
  calls = 0;

  constructor(private readonly adapter: MapAdapter) {}

  /**
   * The MAP dropped every feature-state (a style swap on MapLibre Native, T74, before T1433): no section wears any label now, so every
   * channel forgets what it labelled — the next `label` of a tile labels all of it again. Nothing on the map to clear.
   */
  reset(): void {
    for (const c of this.channels.values()) { c.seen = new Map(); c.dirty = false; }
    this.parked.clear();
  }

  /**
   * (T2149) PUT A CHANNEL ASIDE: the look on screen draws nothing of it (another tab does), so its values go and its labels
   * stay on the map, unread. The same labelling handed back (`set`) finds them there and labels only the tiles that came
   * meanwhile. Whoever parks a channel answers for no layer on screen reading its key.
   */
  park(h: MapHandle, channel: Channel, themeName: string, overrides: Tokens = {}): void {
    const cur = this.channels.get(channel);
    if (!cur) return;
    this.channels.delete(channel);
    this.parked.set(channel, cur);
    this.adapter.setChannel(h, channel, null, themeName, overrides);
  }

  /** (T2149) Every parked channel not in `keep` loses its labels: the look draws it now and has no data for it, or the pair is not proven. */
  unpark(t: LabelTarget, r: TileRenderer, keep: readonly Channel[]): void {
    let clear = false;
    for (const [channel, c] of [...this.parked]) if (!keep.includes(channel)) { this.parked.delete(channel); clear ||= c.dirty; }
    if (!clear) return;
    this.clearLabels(t, r);
    for (const tile of r.loaded()) this.label(t, tile);
  }

  /** Every feature-state off the map, what was not ours put back, and every channel's labels forgotten (`set`, steps 2-4). */
  private clearLabels(t: LabelTarget, r: TileRenderer): void {
    for (const layer of LABEL_SOURCE_LAYERS) t.clearAll(layer);
    r.restore();
    this.reset();
  }

  /**
   * (T1681) THE WEB MAP WAS REBUILT (a lost graphics context, or workers the browser ended): the style came back with its
   * paint, and with no feature-state at all. The caller has told its renderer to forget; the highlight and the pushed data
   * go back, the tiles held are labelled again, and each channel's values with them (the basins' are feature-state too).
   */
  rebuilt(h: MapHandle, t: LabelTarget, r: TileRenderer, themeName: string, overrides: Tokens = {}): void {
    this.reset();
    r.restore();
    for (const tile of r.loaded()) this.label(t, tile);
    for (const [channel, c] of this.channels) this.adapter.setChannel(h, channel, c.values(), themeName, overrides);
  }

  /** True while any channel is installed: only then does a tile need labelling. */
  get active(): boolean { return this.channels.size > 0; }

  /**
   * Label every section of a tile with every installed channel's label it does not wear yet — ONE state call per
   * section, whatever the number of channels. Synchronous, so a tile labelled in its own load event draws its first
   * frame in colour. A section a channel has no label for (no class: nothing speaks for it) is left without that key,
   * which the style draws as it always drew such water. Returns how many states were set.
   */
  label(t: LabelTarget, tile: TileSections): number {
    if (!this.channels.size) return 0;
    const chans = [...this.channels.values()];
    let n = 0;
    for (const layer of LABEL_SOURCE_LAYERS) {
      const ids = tile[layer];
      if (!ids) continue;
      const seen = chans.map((c) => {
        let s = c.seen.get(layer);
        if (!s) c.seen.set(layer, s = new Seen());
        return s;
      });
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i]!;
        if (!Number.isInteger(id) || id < 0) continue;
        let state: Record<string, unknown> | null = null;
        for (let k = 0; k < chans.length; k++) {
          if (seen[k]!.has(id)) continue;
          seen[k]!.add(id);
          const v = chans[k]!.labels.label(id);
          if (v === undefined) continue;
          // (T832) a label cleared is written as its non-null sentinel: iOS's bridge drops a null-valued key
          const key = chans[k]!.labels.key;
          (state ??= {})[key] = v === null ? unsetValue(key) : v;
          chans[k]!.dirty = true;
        }
        if (state === null) continue;
        t.setState(layer, id, state);
        n++;
      }
    }
    this.calls += n;
    return n;
  }

  /**
   * What one channel is told, every time it may have changed.
   *
   * SAME LABELLING, OTHER VALUES. Status (a new day): ONE repaint of the day (`setChannel`), no feature-state call.
   * Standing (a feed refresh, a horizon or quantity change): the tiles already loaded are RELABELLED with the new
   * values — feature-state only, no clear and no tile reload — and every tile that loads after is labelled from them;
   * then the basins' values (`setChannel`). The same values again: nothing.
   *
   * ANOTHER LABELLING, OR NONE (a release swap, P11; the pair no longer proven; the data withdrawn): a label means
   * something only within one labelling, so every label of this channel on the map is now a WRONG colour, not a grey
   * one — the worse failure. In one synchronous step, so no frame sees a half-done state:
   *   1. drop this channel's colouring (its modes paint plain, or `missing` where that is the honest answer);
   *   2. if this channel has labels on the map: clear every feature-state on stream, lake and wetland — which takes
   *      every other channel's labels, the `selected` highlight and any pushed data with it, so
   *   3. the renderer puts the highlight and the data back (`restore`), and
   *   4. every channel forgets which ids wear its label (the clear took them all);
   *   5. only then: label every tile already loaded, for every channel now installed, and install the new values.
   * A channel installed for the FIRST time has nothing to clear: the loaded tiles take its label beside the others'.
   */
  set(h: MapHandle, t: LabelTarget, r: TileRenderer, channel: Channel, input: ChannelInput | null,
      themeName: string, overrides: Tokens = {}): void {
    const back = this.parked.get(channel);
    if (back) {
      // (T2149) back on screen: the labels it left are its own again; the same labelling needs only the tiles come since
      this.parked.delete(channel);
      this.channels.set(channel, back);
      if (input && input.labels.of === back.labels.of && input.labels.key === back.labels.key) {
        const moved = input.valuesKey !== back.valuesKey;
        if (!moved || !input.relabels) for (const tile of r.loaded()) this.label(t, tile);
        if (!moved) {      // (values that moved are the ordinary change below)
          this.adapter.setChannel(h, channel, input.values(), themeName, overrides);
          return;
        }
      }
    }
    const cur = this.channels.get(channel);
    if (input && cur && input.labels.of === cur.labels.of && input.labels.key === cur.labels.key) {
      if (input.valuesKey === cur.valuesKey) return;
      cur.valuesKey = input.valuesKey;
      cur.values = input.values;
      if (input.relabels) {
        cur.labels = input.labels;
        cur.seen = new Map();
        for (const tile of r.loaded()) this.label(t, tile);
      }
      this.adapter.setChannel(h, channel, input.values(), themeName, overrides);
      return;
    }
    if (!input && !cur) return;
    this.adapter.setChannel(h, channel, null, themeName, overrides);
    if (cur?.dirty) this.clearLabels(t, r);
    this.channels.delete(channel);
    if (input)
      this.channels.set(channel, { labels: input.labels, values: input.values, valuesKey: input.valuesKey, seen: new Map(), dirty: false });
    if (this.channels.size) for (const tile of r.loaded()) this.label(t, tile);
    if (input) this.adapter.setChannel(h, channel, input.values(), themeName, overrides);
  }
}

/**
 * THE KEYS ONLY THE ENGINE WRITES on a section: the channels' labels (the day-profile `p`, the `standing` value, the
 * lake facts' `stocked` and `survey`, the salmon `sp`, the method `gm`, the run `rt`, the temperature `temp`, the issue `gi`, the bank `bk`, the book's half `bb`) — and `status` / `salmon`, the keys of the pushed path T74 removed.
 * Pushed through `data` they would be a second pathway beside the engine (owner 2026-10-21: "it should be a single
 * pathway"): both maps refuse them, and report it (tools/one-colouring-engine.test.ts).
 */
export const ENGINE_KEYS: readonly string[] = ["p", "standing", "temp", "status", "stocked", "survey", "sp", "salmon", "gm", "rt", "kn", "gi", "bk", "bb"];

type Pushed = Record<string, Record<string, Record<string, unknown>>>;

/**
 * `data` as the web map applies it: without any value an engine channel owns (a layer that carried one is reported
 * once, under the key the caller used), and with `SECTION_DATA` fanned out to every per-section layer
 * (`spreadSections`, T124). Every web path into `setData` goes through here (tools/one-colouring-engine) — the `data`
 * effect AND the engine's `restore` — so neither can hand the adapter the `sections` key, which is no layer (T124
 * review: the restore did, and `setData` throws on it).
 */
export function withoutEngineKeys(data: Pushed, report: (e: Error) => void): Pushed {
  const out: Pushed = {};
  for (const [layerId, values] of Object.entries(data)) {
    let refused = false;
    const kept: Pushed[string] = {};
    for (const [id, state] of Object.entries(values)) {
      const rest = Object.fromEntries(Object.entries(state).filter(([k]) => !ENGINE_KEYS.includes(k)));
      if (Object.keys(rest).length !== Object.keys(state).length) refused = true;
      if (Object.keys(rest).length) kept[id] = rest;
    }
    if (refused) report(new Error(`pushed ${ENGINE_KEYS.join("/")} on "${layerId}" refused: the map colours `
                                  + "sections through the colouring engine only (MapProps.status, MapProps.standing, MapProps.temps, MapProps.lakes, MapProps.salmon, MapProps.method, MapProps.runs)"));
    if (Object.keys(kept).length) out[layerId] = kept;
  }
  return spreadSections(out);
}
