/**
 * THE WATER'S MAP VIEW (P15), headless: the parts of the water in mouth-first order, the part you are on, ▼ / ▲ over the
 * release's marks graph, the boundary marks, the mouth's exit, the camera's box and the section ids to light — all from
 * the release (`@app/data/regs` `loadWaterGroup`: `part_geo`, `part_mark`, `part_section`, `water_exit`), stepped by
 * `@app/core` waterNav. NAVIGATION, not a regulation: nothing here decides what is open or kept.
 *
 *   waterMapStep   the pure reducer: ▼, ▲ (one line through every part, T750: never a choice), tap a part, a mark, ⤢
 *   waterMapView   the pure view model a component draws (every string finished here, AGENTS rule 33)
 *   useWaterMap    the store → group read (one keyed read per table per item), the start part, the state
 *
 * THE START PART is the regulations view's: the frame's part, else the part `targetFor` picks for the tapped section
 * (`useRegsTarget`, the same read the Regulations view makes) — so the map opens on the part the page was showing.
 * AND THE STEPPED PART IS THE FRAME'S (one water screen): every move to another part is handed to the caller
 * (`onPart`), which makes it the frame's part (the route's `part` action), so the Regulations and Conditions views of
 * the water are on the part the map is on — the map never holds a part the rest of the screen does not.
 *
 * ACROSS WATERS: ▲ on the top of a water that goes on from another (the Vedder, from the Chilliwack), or ▼ on the
 * mouth part of one that goes on as another, is not a step in this group — the view model says which water and part
 * (`up.cross` / `down.cross`), and the caller opens it (`crossAction`, Map in front) IN PLACE of this one: one system.
 *
 * NO GEOMETRY: the tiles draw the water; the release says which sections are which part (lit by feature-state through
 * the map adapter's one `highlight` call: `selected` on this part, `water` on the rest) and each part's box.
 */
import { useContext, useMemo, useRef, useState } from "react";
import {
  reportOnce, crossLabel, crossDown, crossUp, entryNames, entryPieces, entryPlaces, exitLabel, groupBounds, mergeNav, itemNote, markA11y, markLabel, mouthA11y, mouthLabel, navSections, partAt, partBounds, partKind,
  bcToday, closesAtNoon, dfoGap, dfoReadAt, inSeasonGap, inSeasonOldAt, isoDayOf, joinInSeason, mayCloseAtNoon, mayNotBeForAll, nameUnder, now as clockNow, onePartLabel, openNotForAll, partAnswers, partEnds, partName, partOfSection, partRowAria, partWhere, stepDown, stepUp, TIDAL_SHEET_WORDS, WATER_MAP_WORDS, wholeAria, wholeLabel, type Bbox,
  type NavCross, type NavExit, type PartAnswer, type PartPlaces, type StatusIndex, type WaterGroup,
} from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { loadRawWaterGroup, loadRegsInputs, loadTidalWater, type GroupStore, type RegsStore, type TidalWater } from "@app/data/regs";
import { releaseFault } from "./askAgain";
import { answerFor, askedFor, useAsync, type Async } from "./async";
import { useFeedVersion } from "./feedVersion";
import { useFrameView } from "./frameView";
import { InSeasonContext } from "./inseason";
import { openWater } from "./openWater";
import { regsDay } from "./regs";
import { salmonKeyOf, salmonOf, type SalmonLoader } from "./salmonKey";
import type { RouteAction, View } from "./route";

// ── the state and its step ───────────────────────────────────────────────────────────────────────────────────────────

export interface WaterMapState {
  /** The part you are on: an index into the group's mouth-first `parts`. */
  readonly at: number;
  /** ⤢: the camera frames the whole water rather than the part. */
  readonly whole: boolean;
  /** The boundary mark that is open (its index in the group's `marks`), or null. */
  readonly mark: number | null;
  /** (T150) The list of the water's parts under the map is open. Closed at the start; (T1833) open, it stays open while the
   *  reader moves between the parts, until they close it. */
  readonly list: boolean;
  /** (T2168, owner 2026-12-31: "Yes fix it") The open list came with the water (a search result, a plain link), the reader did not open it: back
   *  and Escape go past it. Until they close it; opened again it is theirs. */
  readonly given?: true;
}

export type WaterMapAction =
  | { type: "down" }
  | { type: "up" }
  | { type: "part"; ix: number }
  /** A tap on the map: the section id; a section of another water changes nothing here. */
  | { type: "section"; sid: number }
  | { type: "mark"; ix: number | null }
  | { type: "whole" }
  /** (T150) Open or close the list of parts. */
  | { type: "list" };

/** (T1140) `list`: the list of parts opens open (the Regulations or Conditions head's line: `WaterFrame.parts`). */
export const waterMapStart = (at: number, whole = false, list = false, given = false): WaterMapState =>
  ({ at, whole, mark: null, list, ...(list && given ? { given: true as const } : {}) });

/** Another part: its own frame and no open mark; (T1833) an open list stays open, so the next part is one press away. */
const go = (s: WaterMapState, at: number): WaterMapState => waterMapStart(at, false, s.list, s.given);
/** (T750) The one next part that way (the water's one line), or null at its end. */
const next = (g: WaterGroup, at: number, dir: "up" | "down") => (dir === "up" ? stepUp(g, at) : stepDown(g, at));

/** One step of the water map. Pure: an end, a stray index or a tap off the water leaves the state as it was. */
export function waterMapStep(g: WaterGroup, s: WaterMapState, a: WaterMapAction): WaterMapState {
  const ok = (i: number) => Number.isInteger(i) && i >= 0 && i < g.parts.length;
  switch (a.type) {
    case "down":
    case "up": {
      // (T750) one next part, never a choice: where the water forks, the next in its one line
      const to = next(g, s.at, a.type);
      return to === null ? s : go(s, to);
    }
    case "part": return ok(a.ix) ? go(s, a.ix) : s;
    case "section": {
      const i = partOfSection(g, a.sid);
      return i < 0 ? s : go(s, i);
    }
    case "mark":
      if (a.ix === null) return s.mark === null ? s : { ...s, mark: null };
      if (!g.marks[a.ix]) return s;
      return { ...s, mark: s.mark === a.ix ? null : a.ix };        // a second tap closes it
    case "whole": return { ...s, whole: !s.whole, mark: null };
    // a water of one part has no list to open
    case "list": return g.parts.length > 1 ? waterMapStart(s.at, s.whole, !s.list) : s;
  }
}

// ── the view model ────────────────────────────────────────────────────────────────────────────────────────────────────

/** A part as the controls name it. */
export interface WaterMapPartVM {
  readonly ix: number;
  readonly item: string;
  readonly partIx: number;
  /** Its short name where its water has several parts, else its water's name (the prototype's `partName`). */
  readonly name: string;
  /** Its water's name where that water has several parts in view, else "". */
  readonly note: string;
}

/** A boundary mark the map draws (only the marks the release places: a split lake's item boundaries have none) — and
 *  (T985) the water's MOUTH (`mouth`), last, where the release places it (`NavExit.at`). */
export interface WaterMapMarkVM {
  /** Its index in the group's marks: what a tap hands back. The mouth is no boundary: -1. */
  readonly ix: number;
  /** (T985, owner 2026-11-21) The water's mouth: labelled "Flows into <water>" on the mouth part, as a boundary is on the
   *  parts it ends. A tap opens `into` (the receiving water at the part the mouth meets, the bar's "Flows into" link);
   *  `into` null: tidal water, nothing to open (T345). */
  readonly mouth?: { readonly into: { readonly item: string; readonly part: number | null } | null };
  readonly lon: number;
  readonly lat: number;
  /** (T997 round 2) Shown beside the ring at the lit part's own two ends only, as its name says them; else null (a ring
   *  alone, the open mark too: the pop says its words). */
  readonly label: string | null;
  readonly a11y: string;
  readonly on: boolean;
}

export interface WaterMapStepVM {
  readonly label: string;
  readonly aria: string;
  readonly disabled: boolean;
  /** the water it steps into, with its name (the view says it in the "Go to …?" sheet; no words are cut out of the label) */
  readonly cross: { readonly item: string; readonly part: number; readonly name: string } | null;
}

export interface WaterMapVM {
  readonly parts: readonly WaterMapPartVM[];
  readonly current: WaterMapPartVM;
  /** (T1140, owner "Drop the repeat") the current part's name as the bar shows it under `where` (`nameUnder`); its full
   *  name (`current.name`) is the label a screen reader says */
  readonly shown: string;
  /** (T2158) each part's `shown`, in the parts' order */
  readonly partNames: readonly string[];
  /** (T2158) which parts are side channels only, in the parts' order */
  readonly partSides: readonly boolean[];
  /** The water line above the part's name: the water's own name ("Chilliwack River"), never a part count (T1140). */
  readonly where: string;
  /** ▼ / ▲: the label, its words for a screen reader (`aria`), whether it is an end, and — where it
   *  steps into ANOTHER water (`water_continue`) — that water and its part, for the caller to open (`crossAction`). */
  readonly down: WaterMapStepVM;
  readonly up: WaterMapStepVM;
  /** (T1347) false on a lake or wetland with nowhere to step: no direction, so no "Lowest part" / "Highest part" buttons.
   *  A river keeps them (disabled at its ends, held in place: T875); a lake split into areas still steps between them. */
  readonly steps: boolean;
  readonly marks: readonly WaterMapMarkVM[];
  /** The open mark: its words, the parts above it and the part below it (T1922: none on a side outside B.C.). */
  readonly pop: {
    readonly title: string; readonly close: string;
    readonly upLabel: string; readonly up: readonly WaterMapPartVM[];
    readonly downLabel: string; readonly down: readonly WaterMapPartVM[];
  } | null;
  /** At the lowest part: the water its mouth flows into, opened at the part the mouth meets — or, `tidal` (T345), only
   *  said: the mouth meets tidal water, which no water map holds, so there is nothing to open. */
  readonly exit: { readonly label: string; readonly name: string; readonly item: string; readonly part: number | null;
                   readonly tidal?: true } | null;
  /** (T214 item 4) The water's mouth flows into another water, at ANY part: the bar keeps a place for the line at every part, so it
   *  appearing at the mouth part (and going again one step up) never moves the steps or "Show regulations". */
  readonly exitHeld: boolean;
  readonly whole: { readonly label: string; readonly aria: string; readonly on: boolean };
  /** The camera: this part's box, or the whole water's under ⤢; `fitKey` changes when the camera should move. */
  readonly bounds: Bbox | null;
  /** (T1411) the whole water's box, whatever the camera frames: where its satellite corridor's lines are read */
  readonly wholeBounds: Bbox | null;
  /** (T1531) the open part's own box (no room for labels): what is saved of a long water is told of this part */
  readonly partBox: Bbox | null;
  /** each part's own box, in `partSids`' order: a satellite save of the whole water is read part by part */
  readonly partBoxes: readonly (Bbox | null)[];
  /** (T1411) where the water's mouth is, [lon, lat] (`NavExit.at`): its satellite corridor's km are counted from it. Null:
   *  the release does not place it (a headwater, a lake, a release cut before T985) */
  readonly mouthAt: readonly [number, number] | null;
  /** (T1411) each part's `part_section` sids, mouth first (`parts`' order): a satellite corridor's part is made of them */
  readonly partSids: readonly (readonly number[])[];
  /** (T2101) each part's release parts (`NavPart.pieces`), in the same order */
  readonly partPieces: readonly (readonly number[])[];
  /** (T1411) the kind of water ("stream", "lake", "wetland": `partKind`), for its corridor's words and length */
  readonly kind: string;
  /** (T1411) the shown part's water's own name ("Mamquam River"), always (`where` says "Whole water" for one part) */
  readonly waterName: string;
  readonly fitKey: string;
  /** Feature-state `selected`: exactly this part's `part_section` sids. */
  readonly selected: readonly number[];
  /** Feature-state `water`: the rest of the water's sids. */
  readonly water: readonly number[];
  /** What the big button ("Show regulations for this part") opens; its words are the view's (`WATER_MAP_WORDS.show`). */
  readonly regs: { readonly item: string; readonly partIx: number };
  /**
   * (T150) THE PARTS OF THIS WATER, by name, under the map — the header's Parts sheet moved here (owner 2026-10-23):
   * tiny parts are hard to tap and a screen reader cannot tap a map. Every part in mouth-first order (a split lake's
   * areas too); `here` on the part shown. A pick is `{type: "part", ix}`. Null for a water of one part.
   */
  readonly list: {
    readonly title: string;
    /** The toggle's words: "Show all 15 parts" while closed, "Hide the list of parts" while open. */
    readonly toggle: string;
    readonly open: boolean;
    /** (T2168) open since the water was opened, not by the reader (`WaterMapState.given`): no back step */
    readonly given: boolean;
    readonly rows: readonly (WaterMapPartVM & { readonly aria: string; readonly here: boolean })[];
  } | null;
  /** (T875) A water of one part (`list` null): the quiet line that holds the list toggle's place ("This river is one
   *  part"), so the bar is as tall on a water of one part as on one of many and a step between them moves nothing. */
  readonly onePart: string | null;
}

/**
 * (T985, owner 2026-11-21: "Label the mouth end") THE MOUTH'S MARK: a water with an exit is labelled "Flows into
 * <water>" at its downstream end — on the mouth part, where it is that part's lower end (T997 round 2: no placed boundary
 * is its lower end, `partEnds`); a ring alone on the others. Only where the release places the mouth (`exit.at`); a
 * release cut before it has none.
 */
function mouthMark(g: WaterGroup, onMouthPart: boolean): WaterMapMarkVM[] {
  const e = g.exit;
  if (!e?.at) return [];
  return [{ ix: -1, lon: e.at[0], lat: e.at[1], label: onMouthPart ? mouthLabel(e) : null, a11y: mouthA11y(e), on: false,
            mouth: { into: e.tidal ? null : { item: e.item, part: e.part } } }];
}

/** (T985) What a tap on a drawn mark does: a boundary opens (or closes) its words (`act`); the mouth opens the receiving
 *  water at the part it meets (`open`, the bar's "Flows into" link); the mouth on tidal water: nothing (null). */
type MarkTap = { readonly act: WaterMapAction }
  | { readonly open: { readonly item: string; readonly part: number | null } } | null;
export function markTap(m: WaterMapMarkVM): MarkTap {
  if (!m.mouth) return { act: { type: "mark", ix: m.ix } };
  return m.mouth.into ? { open: m.mouth.into } : null;
}

const partVM = (g: WaterGroup, i: number): WaterMapPartVM => {
  const p = g.parts[i]!;
  return { ix: i, item: p.item, partIx: p.partIx, name: partName(g, i), note: itemNote(g, i) };
};

/**
 * (T1305, owner 2026-11-29: "labels hidden by default at the zoom amount") THE OPENING FIT HOLDS THE END LABELS. The map hangs
 * one label above its ring and one below (`labelAnchors`), so a part fitted edge to edge cut both at the frame. The box is
 * widened before it is fitted: a quarter of its height above and below (and never less than an eighth of its width, so an
 * east-west part gets room too), an eighth of its width at the sides. A share of the box, not pixels: the fit's own padding
 * is pixels and the box is degrees, so one rule serves every zoom, and a zoom held at the fit's limit only centres it.
 */
export function withLabelRoom(b: Bbox | null, labelled: boolean): Bbox | null {
  if (!b || !labelled) return b;
  const w = b[2] - b[0], h = b[3] - b[1];
  const v = Math.max(h * 0.25, w * 0.125), x = w * 0.125;
  return [b[0] - x, b[1] - v, b[2] + x, b[3] + v];
}

/** The view model for state `s` (null for a group with no parts: nothing to show). */
export function waterMapView(g: WaterGroup, s: WaterMapState): WaterMapVM | null {
  if (!g.parts.length) return null;
  // the state's part is one the group holds (`waterMapStep` never leaves it, `waterMapStartIx` throws first): never clamped
  if (!Number.isInteger(s.at) || s.at < 0 || s.at >= g.parts.length)
    throw new Error(`water map: part ${s.at} of a group of ${g.parts.length}`);
  const at = s.at;
  const W = WATER_MAP_WORDS;
  const down = stepDown(g, at), up = stepUp(g, at);
  const step = (dir: "up" | "down", to: number | null, cross: NavCross | null): WaterMapStepVM => {
    const fwd = dir === "up" ? W.up : W.down, end = dir === "up" ? W.highest : W.lowest;
    const label = cross ? crossLabel(dir, cross) : to !== null ? fwd : end;
    return { label, aria: label, disabled: to === null && !cross, cross: cross ? { item: cross.item, part: cross.part, name: cross.name } : null };
  };
  const current = partVM(g, at);
  const { selected, water } = navSections(g, at);
  const open = s.mark === null ? null : g.marks[s.mark];
  if (open === undefined) throw new Error(`water map: mark ${s.mark} of ${g.marks.length}`);
  const oneWater = new Set(g.parts.map((p) => p.item)).size === 1;
  // (T997 round 2, owner 2026-11-22: "Only need boundaries for highlighted section") ONLY THE LIT PART'S OWN TWO ENDS
  // ARE LABELLED, in the words its name says them (`partEnds`); every other boundary — the open one included, whose words
  // are the pop's title — is a ring alone (its tap and its words for a screen reader unchanged). The same under ⤢: the
  // part stays lit on the whole water, so its two ends are still the ones named. At most two labels: the map hangs one
  // above its ring and one below (`@app/map` `labelAnchors`), so they never cover each other at any zoom (T465).
  const ends = partEnds(g, at);
  const words = new Map<number, string>();
  if (ends.lo) words.set(ends.lo.ix, ends.lo.words);
  if (ends.hi && !words.has(ends.hi.ix)) words.set(ends.hi.ix, ends.hi.words);
  const marks: WaterMapMarkVM[] = [];
  g.marks.forEach((m, ix) => {
    if (m.lon === null || m.lat === null) return;            // a boundary with no place: in the graph, not drawn
    marks.push({ ix, lon: m.lon, lat: m.lat, label: words.get(ix) ?? null, a11y: markA11y(g, m), on: ix === s.mark });
  });
  return {
    parts: g.parts.map((_, i) => partVM(g, i)),
    current,
    where: partWhere(g, at),
    shown: nameUnder(partWhere(g, at), current.name),
    partNames: g.parts.map((_, i) => nameUnder(partWhere(g, i), partVM(g, i).name)),
    // by the place facts: most side parts do have km, so `side` (no km) misses them; it stands in where a release ships no place facts
    partSides: g.parts.map((p) => (p.place ? p.place.shape === "side" : !!p.side)),
    down: step("down", down, crossDown(g, at)),
    up: step("up", up, crossUp(g, at)),
    steps: partKind(g, at) === "stream" || down !== null || up !== null || crossDown(g, at) !== null || crossUp(g, at) !== null,
    marks: [...marks, ...mouthMark(g, down === null && ends.lo === null)],
    // a mark with no named place (no end token) is titled "Boundary" — the words it has, nothing composed
    pop: open ? { title: markLabel(g, open) ?? W.boundary, close: W.close,
                  upLabel: W.upstreamSide, up: open.up.map((i) => partVM(g, i)),
                  downLabel: W.downstreamSide, down: open.down === null ? [] : [partVM(g, open.down)] } : null,
    exit: down === null && g.exit
      ? { label: exitLabel(g.exit), name: g.exit.name, item: g.exit.item, part: g.exit.part, ...(g.exit.tidal ? { tidal: true as const } : {}) }
      : null,
    exitHeld: !!g.exit,
    whole: { label: wholeLabel(g, at, s.whole), aria: wholeAria(g, at, s.whole), on: s.whole },
    bounds: withLabelRoom(s.whole ? groupBounds(g) : partBounds(g, at), words.size > 0),
    wholeBounds: groupBounds(g),
    partBox: partBounds(g, at),
    partBoxes: g.parts.map((_, i) => partBounds(g, i)),
    mouthAt: g.exit?.at ?? null,
    partSids: g.parts.map((p) => p.sids),
    partPieces: g.parts.map((p) => p.pieces),
    kind: partKind(g, at),
    waterName: g.parts[at]!.itemName,
    fitKey: s.whole ? `${g.parts[0]!.item}:whole` : `${current.item}:${g.parts[at]!.pieces.join("+")}`,
    selected, water,
    regs: { item: current.item, partIx: current.partIx },
    list: g.parts.length > 1
      ? { title: W.parts, toggle: s.list ? W.partsHide : W.partsShow(g.parts.length), open: s.list, given: !!s.given,
          // a row names its water only where the list holds more than one (a split lake's areas): one river's name
          // under every row says nothing the title does not
          rows: g.parts.map((_, i) => ({ ...partVM(g, i), ...(oneWater ? { note: "" } : {}), aria: partRowAria(g, i),
                                         here: i === at })) }
      : null,
    onePart: g.parts.length > 1 ? null : onePartLabel(g, at),
  };
}

// ── leaving the map: the route actions ──────────────────────────────────────────────────────────────────────────────────

/**
 * "Show regulations for this part": the Regulations view of the water on screen at that part. A split lake's other
 * closure area is the SAME water (owner 2026-10-22 late: a move within a water is no layer), so the frame moves there
 * exactly as a step does (`partAction`) — (T2168) back returns to this map once, on that part, then leaves the water. (T2100) `view`: the tab the
 * water was opened from (`tabView`), Conditions and Facts too.
 */
export function showRegsActions(onScreen: ItemId, item: ItemId, partIx: number, view: View = "regs"): readonly RouteAction[] {
  return [partAction(onScreen, item, partIx), { type: "view", view }];
}

/**
 * "Flows into …": the receiving water, opened on top at the part the mouth meets (the one `openWater` path). `group`
 * (T58): its split-lake areas, when the opener read them — a lake already held in another area is gone back to.
 * (T1023, a staging report of 2026-11-23: show the section it flows into, not the other water's rules) it opens on its MAP,
 * framed on that part (a water with no Map view opens on its first, `openWater`): the link was pressed on a map.
 */
export function exitAction(item: ItemId, part: number | null, group?: readonly ItemId[], view: "map" | "conditions" = "map"): RouteAction {
  return openWater({ item, part, view, group });
}

/** ▲ / ▼ into the water this one goes on from or as (`water_continue`): that water, its Map in front, on the part it
 *  meets this one. A river that changes its name is ONE system (owner 2026-10-22 late), so it REPLACES the water on
 *  screen (the route's `cross`) — to and fro never stacks, and one back leaves the system for where it was opened
 *  from. "Flows into" (`exitAction`) from a tributary stays a layer. */
export function crossAction(item: ItemId, part: number, view?: "conditions"): RouteAction {
  return { type: "cross", item, part, ...(view ? { view } : {}) };
}

/**
 * A part stepped to on the map, as the frame's part (one water screen): this water's part, or — a split lake's other
 * closure area — that area, which then becomes the frame's water.
 */
export function partAction(onScreen: ItemId, item: ItemId, partIx: number): RouteAction {
  return item === onScreen ? { type: "part", part: partIx } : { type: "part", part: partIx, item };
}

// ── the hook ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const ids = new WeakMap<object, number>();
let nextId = 0;
const idOf = (o: object): number => { let i = ids.get(o); if (i === undefined) ids.set(o, i = ++nextId); return i; };

/** The group of `item`, read once per (store, item): as the release cuts it (`raw`: one entry per part) and as the map joins
 *  it (`g`). (T228) `salmonKey`: each section's salmon reading (`@app/core` `salmonTimelineKey`, the live feed over the
 *  release) — pieces of a part join only where it reads them alike. (T1140: the one group hook; `useWaterGroup`, the
 *  joined group alone, went with its last reader.) */
function useWaterGroups(store: GroupStore | null, item: ItemId | null, salmonKey: ((sid: number) => string) | null) {
  const key = `water-group:${store ? idOf(store) : ""}:${item ?? ""}`;
  const read = useAsync(async () => (store && item ? { key, g: await loadRawWaterGroup(store, item) } : null), key,
    !!store && !!item);
  // (T444) THE ANSWER IS THIS WATER'S OR NONE: for the one render after the key changes `useAsync` still holds the last
  // key's answer, and the Chilliwack's group met the Vedder's part in `waterMapStartIx` ("part 0 of gnis:3062 is not in
  // its group"). An answer to another question is loading here; no water, no group.
  const raw: Async<WaterGroup | null> = !store || !item ? { state: "ready", value: null, error: null }
    : read.state !== "ready" ? read
      : read.value?.key === key ? { state: "ready", value: read.value.g, error: null }
        : { state: "loading", value: null, error: null };
  // the salmon grouping is joined in memory: a feed change re-groups without a read (or a loading state)
  const g = useMemo(() => (raw.value ? mergeNav(raw.value, salmonKey) : null), [raw.value, salmonKey]);
  return { raw, g };
}

/**
 * (T228) `salmonKeyOf` (`salmonKey.ts`, the live salmon key) as a hook, for `useMapEntries` / `useWaterMap`: asked again, in place, when a DFO feed is taken.
 * Null until read, or where the release ships no salmon — nothing then joins.
 */
export function useSalmonKey(loader: SalmonLoader | null, store: Pick<RegsStore, "itemOrd" | "parts"> | null,
                             item: ItemId | null): ((sid: number) => string) | null {
  const key = `water-salmon:${loader ? idOf(loader) : ""}:${store ? idOf(store) : ""}:${item ?? ""}`;
  const dfo = useFeedVersion("dfo");   // (owner 2026-10-29) a DFO feed taken: compared again, in place
  const r = useAsync(async () => (loader && store && item ? salmonKeyOf(loader, store, item) : null),
    `${key}#${dfo}`, !!loader && !!store && !!item, key);
  return r.state === "ready" ? r.value : null;
}

/** (T2101) What "Open" would leave out on part `partIx` of `item` that day: `some`, it is not true for all (core `openNotForAll`); (T2125) `noon`,
 *  the book closes it from noon (`closesAtNoon`). Its page is read only where a rule may say so. */
export async function partOpenBut(store: RegsStore, item: string, partIx: number, on: Date): Promise<{ readonly some: boolean; readonly noon: boolean }> {
  const ord = await store.itemOrd(item), akey = ord === null ? null : (await store.parts(ord))[partIx]?.akey ?? null;
  const no = { some: false, noon: false };
  if (akey === null) return no;
  const [own, rules] = await Promise.all([store.akey(akey).then((k) => store.ruleset(k.ruleset)), store.rules()]);
  if (![...own.reach, ...own.trib].some((ix) => mayNotBeForAll(rules.get(ix)!) || mayCloseAtNoon(rules.get(ix)!))) return no;
  const d = regsDay(on);
  const page = await loadRegsInputs(store, { kind: "part", item, partIx }, d.day, d.weekday, d.calendarYear);
  return { some: openNotForAll(page), noon: closesAtNoon(page) };
}

/**
 * (T2101) THE TWO ANSWERS OF EACH ROW IN THE OPEN LIST OF PARTS (core `partAnswers`), on the map's day; null: the rows say names alone.
 * They are said only when all that can change them is known: DFO's salmon and the in-season notices, neither checked too long ago (`dfoGap`,
 * `inSeasonOldAt`), and each part's closures to some (`partOpenBut`). Else a closed part could say "Open".
 * `status`: the map's own day and rule-book index. `noticed`: the sections of `item` that notices in force cover; null: not known yet. A split
 * lake's other areas are asked by the notice's water alone: one on any of an area leaves all its rows with no answer.
 */
export function usePartAnswers(loader: SalmonLoader | null, store: RegsStore | null, vm: WaterMapVM | null,
                               status: { readonly index: StatusIndex; readonly day: Date } | null, item: string | null,
                               noticed: readonly number[] | null): readonly (readonly PartAnswer[])[] | null {
  const season = useContext(InSeasonContext);
  const placed = inSeasonGap(season) === null && !season.failure && inSeasonOldAt(season, clockNow()) === null ? noticed : null;
  const rows = vm?.list?.open && status ? vm.list.rows : [], pieces = vm?.partPieces, iso = status ? isoDayOf(status.day) : "";
  const key = `part-answers:${loader ? idOf(loader) : ""}:${store ? idOf(store) : ""}:${iso}:${rows.map((r) => `${r.item}/${pieces![r.ix]!.join("+")}`).join("|")}`;
  const dfo = useFeedVersion("dfo");
  const read = answerFor(useAsync(askedFor(key, async () => {
    const [facts, but] = await Promise.all([salmonOf(loader!, store!, [...new Set(rows.map((r) => r.item as ItemId))]),
      Promise.all(rows.map((r) => Promise.all(pieces![r.ix]!.map((p) => partOpenBut(store!, r.item, p, status!.day)))))]);
    return facts && { facts, some: but.map((r) => r.some((b) => b.some)), noon: but.map((r) => r.length > 0 && r.every((b) => b.noon)) };
  }), `${key}#${dfo}`, !!loader && !!store && rows.length > 0, key), key);
  const got = rows.length ? read.value : null, sids = vm?.partSids, list = vm?.list?.rows, index = status?.index, day = status?.day.getTime();
  return useMemo(() => {
    if (!got || !placed || !sids || !list || !index || day === undefined
      || dfoGap({ missing: false, readAt: dfoReadAt(got.facts, sids.flat()), now: clockNow() })) return null;
    const on = new Date(day), isToday = iso === isoDayOf(bcToday()), there = season.data ? joinInSeason(season.data.feed, season.data.links, iso).matched.filter((c) => c.phase !== "upcoming") : [];
    const shut = new Set([...placed, ...sids.flatMap((s, i) => (list[i]!.item !== item && there.some((c) => c.waters?.[list[i]!.item]) ? s : []))]);
    return sids.map((s, i) => partAnswers(index, got.facts, s, on, got.some[i]!, shut, got.noon[i]! ? (isToday ? "today" : "that day") : null));
  }, [got, placed, sids, list, index, day, iso, item, season.data]);
}

/** The map's entries of a water, as the other views read them (`useMapEntries`). */
export interface MapEntries {
  /** each part → the name of the entry holding it (`entryNames`): the header's, the Parts sheet's, the place line's */
  readonly names: ReadonlyMap<number, string>;
  /** each part → the pieces of the entry holding it (`entryPieces`): a page's in-season coverage */
  readonly pieces: ReadonlyMap<number, readonly number[]>;
  /** (T1140) each part → where its entry sits in the map's list and whether another has other rules (`entryPlaces`):
   *  the heads' line to the other parts; empty where the map shows one entry */
  readonly places: PartPlaces;
}

/**
 * (T517) THE PARTS OF `item` AS ITS MAP SHOWS THEM — the very group the map draws (`useWaterGroups` over the live
 * `useSalmonKey`): each part's entry name (the Regulations header, the Parts sheet, the Conditions view's place label),
 * its entry's pieces (the page's in-season coverage) and (T1140) where its entry sits in the list, so no screen names,
 * covers or counts a part another way. `entries` is null until the group is read (a failed read is the group's,
 * reported by its `useAsync`): `headerOf` then says each part's own name and the page covers its own part.
 *
 * (T1140) And whether the parts are READ (`settled`: the group read, or failed — reported by its `useAsync`): the
 * Regulations view waits for it (`WaterScreen`), so no part's answer is drawn before its parts are read — a split lake's
 * area of one part included (its group holds the other areas). It does NOT wait for the live salmon (T1049: the page
 * draws while its salmon card is still coming): until the salmon is read nothing joins, so a part is named by its own
 * ends, and by its joined span's once the salmon lands — the Map tab names it the same way at the same moment. No water
 * (an unnamed reach) is settled.
 */
export function useMapEntries(loader: SalmonLoader | null, store: RegsStore | null,
                              item: ItemId | null): { entries: MapEntries | null; settled: boolean } {
  const salmonKey = useSalmonKey(loader, store, item);
  const { raw, g } = useWaterGroups(store, item, salmonKey);
  const ready = raw.state === "ready" ? g : null;
  const entries = useMemo(() => (ready && item
    ? { names: entryNames(ready, item), pieces: entryPieces(ready, item), places: entryPlaces(ready, item, salmonKey) }
    : null), [ready, item, salmonKey]);
  return { entries, settled: !store || !item || raw.state !== "loading" };
}

/**
 * Where the map starts in group `g`: the entry holding the frame's part of `item` (`partAt`: a joined entry holds every
 * piece), else — no part on the frame (a water opened whole, before its part is read) — the mouth, a documented rule
 * (waterMap.start.test.ts). A pure function of the frame and the group: the ONE way the map finds its place, whatever
 * way the frame was reached (owner 2026-11-03). A part the group does not hold THROWS: the map says it is unavailable and
 * the failure is reported (`useWaterMap`) — it never opens somewhere else.
 */
export function waterMapStartIx(g: WaterGroup, item: string, part: number | null): number {
  if (part === null) return 0;
  const i = partAt(g, item, part);
  if (i < 0) throw new Error(`water map: part ${part} of ${item} is not in its group`);
  return i;
}

/**
 * (T688, one load path) A WHOLLY TIDAL WATER'S MAP: it lists no part (T278), so `useWaterMap` has no view model and the
 * map had nothing to frame — it kept the camera of the water before and said "The parts of this water are not available",
 * a failure that was not one. The map frames the water itself (the union of its tidal pieces' boxes) and the bar says
 * what is true: a tidal water, with the Regulations view (the tidal card) one press away. The same whichever way the water
 * was opened (a search Open has no part, a tap or an address names the tidal piece).
 */
export interface WaterMapTidalVM {
  readonly name: string;
  readonly title: string;
  readonly body: string;
  readonly bounds: Bbox | null;
  readonly fitKey: string;
  readonly sids: readonly number[];
  readonly regs: { readonly item: string; readonly partIx: number };
}

/** The tidal water's bar and frame (pure). */
export function waterMapTidalView(t: TidalWater): WaterMapTidalVM {
  return { name: t.name, title: WATER_MAP_WORDS.tidal, body: TIDAL_SHEET_WORDS.body[0], bounds: t.bounds,
           fitKey: `${t.item}:tidal:${t.partIx}`, sids: t.sids,
           regs: { item: t.item, partIx: t.partIx } };
}

/**
 * The water map's tidal case: asked only when `wanted` (the group is read and lists no part). Loading while it is read;
 * null: neither the water nor `part` is tidal (so the map really has nothing to show, and says so).
 */
export function useTidalWaterMap(store: RegsStore | null, item: ItemId | null, wanted: boolean, part: number | null = null): Async<WaterMapTidalVM | null> {
  const key = `water-tidal:${store ? idOf(store) : ""}:${item ?? ""}:${part ?? ""}`;
  const r = useAsync(async () => {
    const t = store && item ? await loadTidalWater(store, item, part) : null;
    return { key, vm: t ? waterMapTidalView(t) : null };
  }, key, wanted && !!store && !!item);
  if (!wanted || !store || !item) return { state: "ready", value: null, error: null };
  if (r.state !== "ready") return r.state === "failed" ? r : { state: "loading", value: null, error: null };
  if (r.value.key !== key) return { state: "loading", value: null, error: null };
  // (T747) a tidal water with no frame: reported and unavailable, never left on the camera before
  if (r.value.vm && r.value.vm.bounds === null) {
    const e = releaseFault(new Error(`water map: ${r.value.vm.fitKey} has no frame`));
    reportOnce(`waterMapFrame:${r.value.vm.fitKey}`, e);
    return { state: "failed", value: null, error: e };
  }
  return { state: "ready", value: r.value.vm, error: null };
}

export interface WaterMap {
  readonly vm: WaterMapVM;
  readonly act: (a: WaterMapAction) => void;
  /** (T459) the sections of the water this one flows into, at the part its mouth meets (`useReceivingSections`) */
  readonly receiving: readonly number[];
}

/**
 * (T459, owner 2026-11-06: "all other rivers should be greyed out I think, except downstream maybe") THE WATER THIS ONE
 * FLOWS INTO, kept in colour (muted) while every other water on the water map is grey: the sections of the receiving
 * water's part where the mouth meets it (`g.exit`: `water_exit`, a part of its own map). Nothing for a mouth on tidal
 * water (no map lists it) or a water with no exit. A read that fails, or a part the receiving water's group does not
 * hold, is reported; the map then draws the receiving water grey like the rest — what it shows is still true.
 */
function useReceivingSections(store: RegsStore | null, exit: NavExit | null, salmon: SalmonLoader | null): readonly number[] {
  const part = exit && !exit.tidal ? exit.part : null;
  const item = part !== null ? exit!.item as ItemId : null;
  // the receiving water's entries as ITS map joins them: its own live salmon key (one structure, every screen)
  const salmonKey = useSalmonKey(salmon, store, item);
  const { g } = useWaterGroups(store, item, salmonKey);
  const key = `receiving:${store ? idOf(store) : ""}:${item ?? ""}:${part ?? ""}`;
  // a read that failed is reported by its own `useAsync` (the one place a hook's failure is reported): never twice
  if (!g || item === null) return NO_SIDS;
  const i = partAt(g, item, part!);
  if (i < 0) { reportOnce(key, new Error(`water map: the receiving water ${item} has no part ${part}`)); return NO_SIDS; }
  return navSections(g, i).selected;
}
const NO_SIDS: readonly number[] = [];

/**
 * The water map of `item` on the regs store: `part` the frame's part (null: the part the Regulations view opens for
 * `tapSid`, through the same `useRegsTarget`). Loading while the group or the start part is read; ready(null) for a
 * water with no parts. `onPart`: every step to another part, handed to the caller to make it the frame's part
 * (`partAction`) — the map then starts there again, so nothing it shows disagrees with the frame.
 *
 * A frame moved to a SIBLING of the group (a split lake's other closure area) keeps the group already read: it is the
 * same water, so the map does not go back to loading.
 */
export function useWaterMap(store: RegsStore | null, item: ItemId | null, part: number | null,
                            tapSid: SectionId | null,
                            onPart?: (item: ItemId, partIx: number) => void,
                            /** (T203, T369 D7) The frame's ⤢: framed on the whole water (on the route, never held here). */
                            whole = false,
                            /** (T228, T517) each section's LIVE salmon reading (`useSalmonKey`): parts of one run join
                             *  only where it reads them alike; null: nothing joins */
                            salmonKey: ((sid: number) => string) | null = null,
                            /** (T369 D7) ⤢ pressed: the caller toggles the frame's `whole` (the route's `whole`) */
                            onWhole?: () => void,
                            /** (T459, T517) the salmon slices, for the receiving water's own live key (its map's entries) */
                            salmon: SalmonLoader | null = null,
                            /** (T1140) the frame asks for the list of parts open (`WaterFrame.parts`): the map starts with it
                             *  open, on a water of several parts (one of one part has no list). (T1687) A number counts the presses that
                             *  asked for it: the next one opens a list the reader has closed. (T2168) `true`: the water was opened with it (`given`) */
                            list: boolean | number | "asked" = false,
                            /** (T1545) an UNNAMED reach (no item): its group of one part (`reachMap.ts`), read by the caller */
                            reach: Async<WaterGroup | null> | null = null): Async<WaterMap | null> {
  const read = useRef<{ item: ItemId; g: WaterGroup } | null>(null);
  const unnamed = item === null && reach !== null;
  const inRead = !!item && !!read.current && read.current.g.parts.some((p) => p.item === item);
  const { raw: rawGroup, g: merged } = useWaterGroups(store, inRead ? read.current!.item : item, salmonKey);
  const group: Async<WaterGroup | null> = unnamed ? reach! : rawGroup.state === "ready" ? { state: "ready", value: merged, error: null }
    : { ...rawGroup, value: null };
  // the key the group's parts are found by: the water's item, or the reach's own (its one part's)
  const gKey: string | null = unnamed ? group.value?.parts[0]?.item ?? null : item;
  if (group.state === "ready" && group.value && item && !inRead) read.current = { item, g: group.value };
  // (T369) THE FRAME'S PART, from the one reading of a frame (`frameView.ts`): the part the Regulations view opens
  const fv = useFrameView(store, { item, part, tapSid, at: null });
  const startPart = fv.value?.part ?? null;
  const waiting = fv.state === "loading" && store !== null;
  const g = group.value;
  // (T228) a new salmon grouping re-indexes the pieces: the walk starts again on the frame's part. (T508) Keyed on the
  // GROUPING ITSELF (each entry's pieces and sections), never on the salmon reading's identity: a DFO feed taken
  // (`useFeedVersion("dfo")`) hands a new reading that most often groups the pieces exactly as before, and keyed on its
  // identity that reset an open mark and the parts list under the reader's finger
  const grouping = useMemo(() => (g ? g.parts.map((p) => `${p.item}/${p.pieces.join("+")}/${p.sids.length}:${p.sids[0] ?? ""}`).join(",") : ""), [g]);
  const key = `${group.state}:${gKey ?? ""}:${startPart ?? ""}:${grouping}:${list ? `list${list === "asked" ? list : Number(list)}` : ""}`;
  // THIS FRAME's visit: a new number each time the key changes, so what was held on an EARLIER visit to the same frame
  // (A → B → back to A by Show regulations and back) is never taken for this one's
  const visit = useRef({ key, n: 0 });
  if (visit.current.key !== key) visit.current = { key, n: visit.current.n + 1 };
  const at = visit.current.n;
  const [held, setHeld] = useState<{ at: number; s: WaterMapState } | null>(null);
  // the state as the last step left it, ahead of the render, so two taps before a render are two steps
  const latest = useRef<{ at: number; s: WaterMapState } | null>(null);
  // (T1833) the water whose list of parts the reader left open: a move to another of its parts is a new frame, and the
  // list starts open there too. Another water starts closed
  const listOf = useRef<{ of: string; given: boolean } | null>(null);
  if (grouping && listOf.current !== null && listOf.current.of !== grouping) listOf.current = null;
  // THE PLACE IS THE FRAME'S (owner 2026-11-03, one load path): the part comes from the frame alone
  // (`waterMapStartIx`); what is held here is only what the reader opened on THIS frame (a mark, the list,
  // ⤢), dropped the moment the frame changes
  let startFailed: Error | null = null;
  let heldS: WaterMapState | null = null;
  // (T688) a group with no part (a wholly tidal water: every piece is tidal and never listed) has no part to start on —
  // not a failure: `useTidalWaterMap` frames it
  // (T1687) nor does a tidal part of a river that has others: no list holds it, and the same hook frames it alone
  const tidalPart = !!g && startPart !== null && !!g.tidal?.includes(`${gKey}/${startPart}`);
  try { heldS = held && held.at === at ? held.s : g && gKey && g.parts.length && !tidalPart
    ? waterMapStart(waterMapStartIx(g, gKey, unnamed ? null : startPart), false, (!!list || listOf.current !== null) && g.parts.length > 1,
                    list ? list === true : !!listOf.current?.given) : null; }
  // (no silent fallbacks) a frame on a part its group does not hold: the map is FAILED (shown unavailable) and reported
  catch (e) { startFailed = releaseFault(e instanceof Error ? e : new Error(String(e))); reportOnce(`waterMapStart:${startFailed.message}`, e); }
  // (T369 D7) ⤢ is the FRAME's (`whole`), never held: a view switch, back and a reload keep it
  const s = useMemo(() => (heldS ? { ...heldS, whole } : null), [heldS, whole]);
  const vm = useMemo(() => (g && s ? waterMapView(g, s) : null), [g, s]);
  const receiving = useReceivingSections(store, g?.exit ?? null, salmon);
  // (T369 D3) no part is ADOPTED here any more: a tapped water opens at its part (the opener's `partOf`), and a frame
  // opened part-less reads its part from the same `targetFor` the Regulations view reads (`useFrameView`)
  // no store (no release, or not open yet: the caller says which) or no water: nothing to walk
  if (store === null || (item === null && !unnamed)) return { state: "ready", value: null, error: null };
  if (group.state === "failed") return group;
  // (T2005) the frame's own read lost: which part it is on is not known, so no part is shown for it. A tap the release holds in no part
  // of the water (`RegsInputsError`, reported by the read) is an answer, not a lost file: the water's map opens on its first part
  if (fv.state === "failed" && fv.error?.name !== "RegsInputsError") return fv;
  if (startFailed) return { state: "failed", value: null, error: startFailed };
  // (T747, no silent fallbacks) a part (or a whole water) with no frame: the map was handed no camera and stayed where it
  // was (a province view under "Part 1 of 18"). Said unavailable and reported, never drawn as if framed
  if (vm && vm.bounds === null) {
    const e = releaseFault(new Error(`water map: ${vm.fitKey} has no frame (no part_geo box or midpoint)`));
    reportOnce(`waterMapFrame:${vm.fitKey}`, e);
    return { state: "failed", value: null, error: e };
  }
  if (group.state === "loading" || waiting) return { state: "loading", value: null, error: null };
  if (!g || !s || !vm) return { state: "ready", value: null, error: null };
  const act = (a: WaterMapAction) => {
    if (a.type === "whole") { onWhole?.(); return; }
    const from = latest.current && latest.current.at === at ? { ...latest.current.s, whole } : s;
    const next = waterMapStep(g, from, a);
    if (next === from) return;
    latest.current = { at, s: next };
    listOf.current = next.list ? { of: grouping, given: !!next.given } : null;
    setHeld(latest.current);
    // every move to another part is the frame's (T345): the frame is the one place the map is on. A
    // part picked while the whole water is framed is a move too, onto the part the map already stood on (the frame's
    // ⤢ is dropped by it: a search Open frames the whole water at its first part, and the list's first row was a no-op)
    const a1 = g.parts[next.at]!;
    if (onPart && (next.at !== from.at || (from.whole && !next.whole))) onPart(a1.item as ItemId, a1.partIx);
  };
  return { state: "ready", value: { vm, act, receiving }, error: null };
}
