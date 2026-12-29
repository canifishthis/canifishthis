/**
 * THE WATER MAP'S NAVIGATION (P15): a water's parts in mouth-first order, the boundary marks between them, and a step
 * ▼ downstream / ▲ upstream over that STORED graph — the release's `part_geo` (box), `part_mark` (a boundary: its
 * place, its end token, the part below it and the parts above it) and `water_exit` (where the water's mouth goes), written
 * by the pipeline (P09). Nothing here is a regulation: it is which part is next to which, and the words for it.
 *
 * THE GROUP. A water is one item; a lake divided into closure areas (Kootenay Lake: Main Body, Upper and Lower West
 * Arm, each its own item `part_of` the lake, P09's KNOWN GAP) is the group of its sibling items, walked as one water
 * the way the prototype's map does (`regs-v11.html` `klwa`). Siblings are ordered by their exits (the one that leaves
 * the group is the lowest; each that flows into one already placed comes next), and an exit from one sibling into
 * another is a boundary mark with no place (the release draws none between items) and no end token: it says no words.
 *
 * ONE PART, ONE CONNECTED RUN (T517). The release cuts a water into parts, each one connected stretch (`part_ix` is
 * river order, mouth first); neighbouring parts of one run the DFO salmon chain cuts are joined on the map where the live
 * salmon reads them alike (`mergeNav`). A joined entry knows every part it holds (`pieces`).
 *
 * THE STEP (T750, owner 2026-11-14: "we should only have up or downstream that access all components. we just need to
 * choose the most sensible next item"). ▲ and ▼ walk ONE LINE through every part of the water: the group's `parts` in
 * order (the release's `part_ix`, river order, mouth first — what "Show all N parts" lists), ▲ the next, ▼ the one
 * before. There is no fork and no choice: where the water splits into its own side channels or braids (the Skeena's
 * km-less channel beside the Ecological Reserve) the next part is the next in that order, so pressing ▲ from the lowest
 * part visits every part once and ▼ walks the same line back. The order is decided in Python at build time
 * (`topology.order_parts`: by km from the mouth, a side channel right after the main-stem part it runs beside); the
 * marks only draw and name the boundaries.
 *
 * ACROSS WATERS (owner 2026-10-21: "navigate up if one stream comes directly from another, like vedder from
 * chilliwack"). The release's `water_continue` says which stream goes on as another — the same watercourse under a new
 * name (pipeline `continuation.py`; never a tributary). On the part where this water meets the one it goes on from
 * (`prev`) — the top of its line — ▲ steps into that water's part; on the part where it goes on as the next (`next`) —
 * its lowest part — ▼ steps into the next one's part: one next item past either end, never a choice. A junction anywhere
 * else in the line is a release defect (`waterGroup` throws). The step is the caller's to take: it opens the other
 * water (`crossUp` / `crossDown` say which, and where).
 */
import { endWords, spanName, type EndsTable } from "./ends";
import { waterNoun, WORDS } from "./regs/words";
import type { Bbox } from "./searchGeometry";
import { nameEntries, joinFacts, type AreasTable, type PlaceFact } from "./place";

/** One part of the group as the release stores it, its section ids included (`part_section`). */
export interface NavPart {
  /** The item it belongs to (its durable id) and that item's name and kind. */
  readonly item: string;
  readonly itemName: string;
  readonly kind: string;
  /** Its index in its item's `part` table — what the regulations page and the route name a part by, and its river
   *  order (mouth first). An entry `mergeNav` joined is named by its lowest piece. */
  readonly partIx: number;
  /** (T517) Every release part this entry holds, ascending: `[partIx]`, or the pieces of one run the live salmon joins.
   *  What a frame's part is found by (`partAt`). */
  readonly pieces: readonly number[];
  readonly label: string;
  /** (T517, owner 2026-11-09) What its name is composed from (`@app/core` `spanName`, the one name function): its two
   *  END TOKENS (a joined entry: its first piece's `lo`, its last piece's `hi`); both null — a lake, a whole water, an
   *  unkeyed part — its water's name. */
  readonly lo: string | null;
  readonly hi: string | null;
  /** (T460) A side channel (the release's part with no km). (T750) Said only: the step walks the one line regardless. */
  readonly side?: boolean;
  /** (T1140, owner 2026-11-25 17:31: "The data's own label (Recommended)") A part with no ends and no area of its own
   *  (side channels only): the release's own words for its runs (`PartFacts.runs`, "Side channel, joining 12 km from the
   *  mouth"), its name where its water has several parts (`partName`). */
  readonly said?: string;
  /** (T1191) its place facts (`part_place`), where the release ships them; a joined entry's are its pieces' joined
   *  (`joinFacts`). Present on every part of a release that has them, absent on every part of one that does not. */
  readonly place?: PlaceFact;
  /** (T1191 rule 3) its km span from the mouth (`kmSpans`), where the release ships the place facts and the part is on the
   *  main stem: tells alike entries apart ("Inside Skeena River Eco Reserve (km 63.5–66.6)") */
  readonly km?: readonly [number, number] | null;
  /** (T517) Its rule-set group and connected run: parts sharing both are one run the DFO salmon chain cuts, which the
   *  map joins where the live salmon reads them alike (`mergeNav`). */
  readonly grp: number;
  readonly run: number;
  /** (T1679) The answers keys of its pieces, each once (`part.akey`; [] a part with none): all that a page's rules are read
   *  from but the salmon, so two entries of the same keys have the same rules though their `grp` (which also holds the
   *  no-access tier) differs. Absent: rows that carry none. */
  readonly akeys?: readonly number[];
  /** The box of its geometry `[w, s, e, n]` in degrees, or null where the builder wrote none. */
  readonly box: Bbox | null;
  /** A point on it (`part_geo.mid_lon / mid_lat`), in degrees. */
  readonly mid: readonly [number, number] | null;
  readonly sids: readonly number[];
}

/** (T207) How sure the curator is of where a cut stands — pipeline `models.splits.CONFIDENCE`; absent is high. */
export type Confidence = "high" | "medium" | "low";

export function isConfidence(v: unknown): v is Confidence {
  return v === "high" || v === "medium" || v === "low";
}

/** A boundary between parts: `down` and `up` are indexes into the group's `parts`. No place: not drawn. */
export interface NavMark {
  readonly lon: number | null;
  readonly lat: number | null;
  /** (T517, water/3) the end token the two parts share here (`part_mark.token`, a key of `display.ends`), said by
   *  `markLabel`; null: no named place (a side channel meets, a split lake's areas) — drawn with no words */
  readonly token: string | null;
  /** null: the water below is outside B.C., which is no part of the map (T1922); `up` is empty where the water above is */
  readonly down: number | null;
  readonly up: readonly number[];
  /** T207: the named cut's confidence where it is not high (`part_mark.confidence`). */
  readonly confidence?: Confidence;
}

/** Where the group's mouth flows: the receiving water and the part of it the mouth meets (null: not stored). `tidal`
 *  (T345, owner 2026-10-31: "we aren't doing tidal"): that part is tidal water (the release's tidal cut piece, which no
 *  water map lists) — the line is said, never a way into the receiving water. */
export interface NavExit {
  readonly item: string; readonly name: string; readonly part: number | null; readonly tidal?: boolean;
  /** (T985) The mouth's place, [lon, lat] (`water_exit.lon` / `lat`): where the map labels "Flows into <water>"
   *  (`mouthLabel`). Absent: a release cut before it, which draws no mouth label. */
  readonly at?: readonly [number, number];
}

/** The same watercourse going on as another water (`water_continue`): that water, its part there, and where — `at`,
 *  the index in this group's `parts` — this water meets it. */
export interface NavCross { readonly item: string; readonly name: string; readonly part: number; readonly at: number }

export interface WaterGroup {
  /** Mouth-first. */
  readonly parts: readonly NavPart[];
  /** (T517) The release's `display.ends`: the words every part's name is composed from (`partName`). */
  readonly ends: EndsTable;
  /** (T1191) The release's `display.areas`, where it ships the place facts: then every name is the place composer's. */
  readonly areas?: AreasTable;
  readonly marks: readonly NavMark[];
  readonly exit: NavExit | null;
  /** The water this one goes on as, below its mouth (the Chilliwack's: the Vedder), or null. */
  readonly next: NavCross | null;
  /** The water this one goes on from, above its top (the Vedder's: the Chilliwack), or null. */
  readonly prev: NavCross | null;
  /** (T1687) The tidal parts of the group's items, which are never listed (T278): `item/partIx`. A link can still name one. */
  readonly tidal?: readonly string[];
}

/** One `water_continue` row as an item's rows carry it: the other water (its ord, id and name, from core), `part` this
 *  item's part at the junction and `otherPart` the other water's. */
export interface ContinueRow {
  readonly ord: number; readonly part: number; readonly otherPart: number;
  readonly item: string; readonly name: string;
}

/** One item's rows from the release, as the data layer reads them (degrees, not microdegrees). */
export interface ItemNavRows {
  readonly ord: number;
  readonly item: string;
  readonly name: string;
  readonly kind: string;
  /** `side` (T460): a side channel, the release's part with no km (`part.km` NULL), never a step on the main stem. */
  readonly parts: readonly { readonly partIx: number; readonly label: string;
                              readonly lo: string | null; readonly hi: string | null;
                              readonly side?: boolean; readonly grp: number; readonly run: number;
                              /** (T1679) its answers key (`NavPart.akeys`) */
                              readonly akey?: number | null;
                              /** (T1140) a part with no ends: the release's words for its runs (`NavPart.said`) */
                              readonly said?: string;
                              /** (T1191) its place facts (`NavPart.place`) */
                              readonly place?: PlaceFact;
                              /** (T1191 rule 3) its km span (`NavPart.km`) */
                              readonly km?: readonly [number, number] | null }[];
  /** (T278) the item's TIDAL pieces (no key, never listed): left out of `parts`, and a mark reaching one goes with it */
  readonly tidal: readonly number[];
  /** (T1922, owner 2026-12-24: "should have no outside bc lines or cards for them or way to select them") the item's pieces outside
   *  B.C. (no key, no facts): left out of `parts`; a mark at the border keeps its place and its side in B.C. */
  readonly outside?: readonly number[];
  readonly geo: readonly { readonly partIx: number; readonly box: Bbox | null;
                           readonly mid: readonly [number, number] | null }[];
  readonly marks: readonly { readonly lon: number; readonly lat: number; readonly token: string | null;
                             readonly down: number; readonly up: readonly number[];
                             readonly confidence?: Confidence }[];
  readonly sections: readonly { readonly sid: number; readonly partIx: number }[];
  /** `water_exit`: the receiving item's ord, the part it is met at, and — when the release names it — its id and name. */
  readonly exit: { readonly ord: number; readonly part: number | null; readonly item: string;
                   readonly name: string;
                   /** (T345) the receiving part is tidal (its `part` row: no key, `province_except` "tidal") */
                   readonly tidal?: boolean;
                   /** (T985) the mouth's place, [lon, lat] (absent: a release cut before it) */
                   readonly at?: readonly [number, number] } | null;
  /** `water_continue`: the water this one goes on as (`continuesAs`) and the one it goes on from (`continuesFrom`). */
  readonly continuesAs?: ContinueRow | null;
  readonly continuesFrom?: ContinueRow | null;
}

/** A release defect in a water's map rows: thrown (the map then says it is unavailable, and the read reports it). */
const defect = (i: ItemNavRows, what: string) => new Error(`water map: ${i.item} (ord ${i.ord}) ${what}`);

/**
 * The group, from its items' rows. `all[0]` is the water opened; the others are its siblings (a split lake's other
 * parts) — in any order: they are ordered here by their exits. An item with no parts is left out. `ends`: the release's
 * `display.ends` (the parts' names are composed from it).
 */
export function waterGroup(all: readonly ItemNavRows[], ends: EndsTable, areas?: AreasTable): WaterGroup {
  // an item with no part (a split lake itself: its closure areas own the parts) is not walked, and is no mouth
  const items = all.filter((i) => i.parts.length > 0);
  const byOrd = new Map(items.map((i) => [i.ord, i]));
  // the lowest: an item whose exit leaves the group (or that has none); then each that flows into one placed
  const placed: ItemNavRows[] = [];
  const left = new Set(items.map((i) => i.ord));
  const outside = items.filter((i) => !i.exit || !byOrd.has(i.exit.ord));
  if (items.length && !outside.length) throw defect(items[0]!, "and its siblings flow into each other in a cycle: no mouth");
  for (const i of outside) { placed.push(i); left.delete(i.ord); }
  for (let k = 0; k < placed.length; k += 1) {
    for (const i of items)
      if (left.has(i.ord) && i.exit?.ord === placed[k]!.ord) { placed.push(i); left.delete(i.ord); }
  }
  const stray = items.find((i) => left.has(i.ord));
  if (stray) throw defect(stray, "is reached by no exit from the group's mouth (a cycle among its siblings)");

  const parts: NavPart[] = [];
  const at = new Map<string, number>();                            // `${ord}:${partIx}` → index in `parts`
  for (const i of placed) {
    const geo = new Map(i.geo.map((g) => [g.partIx, g]));
    const sids = new Map<number, number[]>();
    for (const s of i.sections) {
      let l = sids.get(s.partIx);
      if (!l) sids.set(s.partIx, l = []);
      l.push(s.sid);
    }
    // `part_ix` is river order, mouth first (T517)
    for (const p of [...i.parts].sort((a, b) => a.partIx - b.partIx)) {
      const g = geo.get(p.partIx), own = sids.get(p.partIx);
      if (!g) throw defect(i, `part ${p.partIx} has no part_geo row`);
      if (!own) throw defect(i, `part ${p.partIx} has no part_section row`);
      at.set(`${i.ord}:${p.partIx}`, parts.length);
      parts.push({ item: i.item, itemName: i.name, kind: i.kind, partIx: p.partIx, pieces: [p.partIx], label: p.label,
                   lo: p.lo, hi: p.hi, grp: p.grp, run: p.run, ...(p.akey !== undefined ? { akeys: p.akey === null ? [] : [p.akey] } : {}),
                   ...(p.side ? { side: true } : {}),
                   ...(p.said ? { said: p.said } : {}),
                   ...(p.place ? { place: p.place, km: p.km ?? null } : {}),
                   box: g.box, mid: g.mid, sids: [...own].sort((a, b) => a - b) });
    }
  }
  const ix = (i: ItemNavRows, partIx: number, what: string) => {
    const k = at.get(`${i.ord}:${partIx}`);
    if (k === undefined) throw defect(i, `${what} names part ${partIx}, which it does not have`);
    return k;
  };
  const marks: NavMark[] = [];
  for (const i of placed) {
    const tidal = new Set(i.tidal), out = new Set(i.outside ?? []);
    for (const m of i.marks) {
      // (T278) a boundary with a tidal piece goes with the piece (never listed); any other part it names must be here
      if (tidal.has(m.down) || m.up.some((u) => tidal.has(u))) continue;
      // (T1922) the border: the side in B.C. alone; a mark between two pieces outside B.C. is no mark
      const down = out.has(m.down) ? null : ix(i, m.down, "a part_mark");
      const up = m.up.filter((u) => !out.has(u)).map((u) => ix(i, u, "a part_mark"));
      if (down === null && !up.length) continue;
      marks.push({ lon: m.lon, lat: m.lat, token: m.token, down, up, ...(m.confidence ? { confidence: m.confidence } : {}) });
    }
    // a sibling flowing into a sibling: a boundary with no place, from the receiving part to this item's lowest part
    if (i.exit && byOrd.has(i.exit.ord) && i !== placed[0]) {
      const into = byOrd.get(i.exit.ord)!;
      if (i.exit.part === null) throw defect(i, `flows into its sibling ${into.item} at no stored part (water_exit.down_part)`);
      marks.push({ lon: null, lat: null, token: null, down: ix(into, i.exit.part, `${i.item}'s water_exit`),
                   up: [ix(i, lowest(i), "its lowest part")] });
    }
  }
  const low = placed[0];
  // (T1922) a water that leaves B.C. below its lowest part here flows into another water only out there: no "Flows into" line
  const gone = !!low?.outside?.some((x) => x < lowest(low));
  const exit = low?.exit && !gone && !byOrd.has(low.exit.ord)
    ? { item: low.exit.item, name: low.exit.name, part: low.exit.part, ...(low.exit.tidal ? { tidal: true } : {}),
        ...(low.exit.at ? { at: low.exit.at } : {}) } : null;
  // across waters: only into a water outside the group (a sibling is the same water), from a part this group holds
  const cross = (i: ItemNavRows | undefined, c: ContinueRow | null | undefined): NavCross | null => {
    if (!i || !c || byOrd.has(c.ord) || i.outside?.includes(c.part)) return null;
    return { item: c.item, name: c.name, part: c.otherPart, at: ix(i, c.part, "its water_continue row") };
  };
  const top = placed.find((i) => i.continuesFrom);
  const next = cross(low, low?.continuesAs), prev = cross(top, top?.continuesFrom);
  // (T750) the step past an end of the line is the cross: a junction inside the line could never be stepped into
  if (next && next.at !== 0) throw defect(low!, `goes on as ${next.item} at part ${parts[next.at]!.partIx}, not its lowest part`);
  if (prev && prev.at !== parts.length - 1)
    throw defect(top!, `goes on from ${prev.item} at part ${parts[prev.at]!.partIx}, not its top part`);
  const tidal = all.flatMap((i) => i.tidal.map((p) => `${i.item}/${p}`));
  return { parts, ends, ...(areas ? { areas } : {}), marks, exit, next, prev, ...(tidal.length ? { tidal } : {}) };
}

/**
 * (T228, owner 2026-10-28; T517, owner 2026-11-08: "I only want a single mode and stretches cover both types of regulation
 * changes while adapting to new DFO rules") WHICH NEIGHBOURING PARTS ARE ONE ON THE MAP — the ONE join rule, every screen:
 * two parts that share a mark join where they are of one run (same item, rule-set group `grp` and connected run `run`:
 * the pieces the DFO salmon chain cuts, pipeline `topology.by_chain`) AND the LIVE salmon reads them alike (`salmonKey`,
 * per section: the release's chains with the feed's rules over them, so a feed that opens salmon on one of two pieces
 * parts them, and one that closes it again joins them, with no new release). With no reading (`salmonKey` null: not read
 * yet, or a release with no salmon) nothing joins: a cut is never hidden on a guess. A joined entry holds every piece
 * (`pieces`), its frame is their union, and its name runs from its first piece's lower end to its last piece's upper end
 * (`lo` / `hi`, said by `spanName` like any part's). Marks inside a joined entry go; the others, `next` / `prev`, follow
 * the new indexes.
 */
export function mergeNav(g: WaterGroup, salmonKey: ((sid: number) => string) | null): WaterGroup {
  if (!salmonKey) return g;
  const n = g.parts.length;
  const root = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]!]!; return i; };
  const keys = g.parts.map((p) => [...new Set(p.sids.map(salmonKey))].sort().join("|"));
  const one = (a: number, b: number) => {
    const p = g.parts[a]!, q = g.parts[b]!;
    return p.item === q.item && keys[a] === keys[b] && p.grp === q.grp && p.run === q.run;
  };
  for (const m of g.marks) for (const u of m.up) if (m.down !== null && u !== m.down && one(m.down, u)) {
    const a = find(m.down), b = find(u);
    if (a !== b) root[Math.max(a, b)] = Math.min(a, b);
  }
  const newIx = new Map<number, number>();
  const groups: number[][] = [];
  for (let i = 0; i < n; i += 1) {
    const r = find(i);
    if (r === i) { newIx.set(i, groups.length); groups.push([i]); } else groups[newIx.get(r)!]!.push(i);
  }
  // (T766) THE LINE'S ENDS STAY ITS ENDS: entries go by their lowest piece (the mouth's first), but the entry holding the
  // top part goes last — a join around a piece that does not join (parts 1, 3, 4 alike, side channel 2 not) put it in
  // the middle, where ▲ stepped on past it and the step into the water above (`prev`) was never offered
  const top = groups.findIndex((gr) => gr.includes(n - 1));
  if (top > 0) groups.push(...groups.splice(top, 1));
  groups.forEach((gr, k) => { for (const i of gr) newIx.set(i, k); });
  const parts: NavPart[] = groups.map((gr) => {
    const p = g.parts[gr[0]!]!;
    if (gr.length === 1) return p;
    let box: Bbox | null = null;
    for (const i of gr) {
      const b = g.parts[i]!.box;
      if (b) box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b;
    }
    const sids = [...new Set(gr.flatMap((i) => g.parts[i]!.sids))].sort((a, b) => a - b);
    const pieces = [...new Set(gr.flatMap((i) => g.parts[i]!.pieces))].sort((a, b) => a - b);
    // (T1196) the span's name: its lowest piece's lower end to its highest piece's upper end (`spanName`), each from the
    // pieces that HAVE one (a side channel joined to its main-stem part has none; null only when no piece has one);
    // a side channel only if every piece is one (`entryName` then counts them)
    const lo = gr.map((i) => g.parts[i]!.lo).find((t) => t !== null) ?? null;
    const hi = [...gr].reverse().map((i) => g.parts[i]!.hi).find((t) => t !== null) ?? null;
    const side = gr.every((i) => g.parts[i]!.side);
    const { side: _s, said: _w, place: _p, km: _k, ...rest } = p;
    // (T1191) the joined entry's facts and km: its pieces' joined, by the code a shipped part's go through
    const facts = gr.map((i) => g.parts[i]!.place);
    const joined = facts.every((f) => f)
      ? joinFacts(gr.map((i, k) => ({ fact: facts[k]!, lo: g.parts[i]!.lo, hi: g.parts[i]!.hi, km: g.parts[i]!.km ?? null })))
      : null;
    const akeys = gr.every((i) => g.parts[i]!.akeys) ? { akeys: [...new Set(gr.flatMap((i) => g.parts[i]!.akeys!))].sort((a, b) => a - b) } : {};
    return { ...rest, ...akeys, box, sids, pieces, lo, hi, ...(side ? { side: true } : {}),
             ...(joined ? { place: joined.fact, km: joined.km ?? null } : {}) };
  });
  const marks: NavMark[] = [];
  const had = new Set<string>();
  for (const m of g.marks) {
    const down = m.down === null ? null : newIx.get(m.down)!;
    const up = [...new Set(m.up.map((u) => newIx.get(u)!))].filter((u) => u !== down);
    const k = `${m.lon}:${m.lat}:${down}:${up.join(",")}`;
    // a mark inside a joined entry goes; one at the border (T1922: nothing above it on the map, from the start) stays
    if ((m.up.length > 0 && !up.length) || had.has(k)) continue;
    had.add(k);
    marks.push({ ...m, down, up });
  }
  const at = (c: NavCross | null) => (c ? { ...c, at: newIx.get(c.at)! } : null);
  return { parts, ends: g.ends, ...(g.areas ? { areas: g.areas } : {}), marks, exit: g.exit, next: at(g.next), prev: at(g.prev),
           ...(g.tidal ? { tidal: g.tidal } : {}) };
}

/** An item's lowest part: its first in river order (`part_ix`, mouth first). */
function lowest(i: ItemNavRows): number {
  return Math.min(...i.parts.map((p) => p.partIx));
}

/** The group index of the entry holding an item's part (any of its `pieces`: a joined entry holds several), or -1. */
export function partAt(g: WaterGroup, item: string, partIx: number): number {
  return g.parts.findIndex((p) => p.item === item && p.pieces.includes(partIx));
}

/** (T517) THE NAME OF EVERY PART OF `item`, as the map names the entry holding it (`partName` over the group — the same
 *  `mergeNav(group, live salmon key)` the map draws): what the Regulations header and the Parts sheet say, so no screen
 *  names a part another way. */
export function entryNames(g: WaterGroup, item: string): ReadonlyMap<number, string> {
  const out = new Map<number, string>();
  g.parts.forEach((p, i) => { if (p.item === item) for (const k of p.pieces) out.set(k, partName(g, i)); });
  return out;
}

/**
 * (T1140, owner 2026-11-25: the Squamish's plain link opened "Closed all year" on a reach inside an ecological reserve, and
 * nothing said it was one part of two) WHETHER ANOTHER ENTRY OF THE MAP'S LIST HAS OTHER RULES than the one holding each
 * part of `item` (`differs`), over the same `mergeNav(group, live salmon key)` the map draws: another water of the group (a split lake's other area),
 * another rule set (`grp`, the picker's choice), or, with the live salmon read, another salmon reading. Entries of one
 * rule set and one salmon reading (two runs of one rule set a lake parts) are not "different". Empty for a group the map
 * shows as ONE entry: then the page is the whole water's, and says nothing new (a single-part water is unchanged).
 * (T1679, r9-agree-3) nor are two of the same answers keys whose `grp` differs: that is the no-access tier alone (Page Creek's
 * middle part, inside a naval radio station), and the line is about rules.
 */
export interface PartPlace { readonly differs: boolean }
export type PartPlaces = ReadonlyMap<number, PartPlace>;

export function entryPlaces(g: WaterGroup, item: string, salmonKey: ((sid: number) => string) | null): PartPlaces {
  const out = new Map<number, PartPlace>();
  if (g.parts.length < 2) return out;
  // each entry's salmon reading, as `mergeNav` keys it (null: not read, never a difference)
  const keys = salmonKey ? g.parts.map((p) => [...new Set(p.sids.map(salmonKey))].sort().join("|")) : null;
  const other = (a: number, b: number): boolean => {
    const p = g.parts[a]!, q = g.parts[b]!;
    if (p.item !== q.item || (keys !== null && keys[a] !== keys[b])) return true;
    return p.grp !== q.grp && !(p.akeys?.length && p.akeys.join() === q.akeys?.join());
  };
  g.parts.forEach((p, i) => {
    if (p.item !== item) return;
    const differs = g.parts.some((_, j) => j !== i && other(i, j));
    for (const k of p.pieces) out.set(k, { differs });
  });
  return out;
}

/** (T517) Every part of `item` → the pieces of the map entry holding it (a live-joined entry holds several): what a page
 *  on one part reads its in-season coverage over, so the banner covers what the map lights. */
export function entryPieces(g: WaterGroup, item: string): ReadonlyMap<number, readonly number[]> {
  const out = new Map<number, readonly number[]>();
  for (const p of g.parts) if (p.item === item) for (const k of p.pieces) out.set(k, p.pieces);
  return out;
}

/** The group index of the part holding section `sid`, or -1. */
export function partOfSection(g: WaterGroup, sid: number): number {
  return g.parts.findIndex((p) => p.sids.includes(sid));
}

/** (T750) ▲: the next part up the water's one line (the group's order, mouth first), or null at its top. */
export function stepUp(g: WaterGroup, at: number): number | null {
  return at >= 0 && at + 1 < g.parts.length ? at + 1 : null;
}

/** (T750) ▼: the part before it in the water's one line, or null at the lowest part. */
export function stepDown(g: WaterGroup, at: number): number | null {
  return at > 0 && at < g.parts.length ? at - 1 : null;
}

/** ▼ off the end of this water into the one it goes on as: only on the part that meets it, with nothing below. */
export function crossDown(g: WaterGroup, at: number): NavCross | null {
  return g.next && g.next.at === at && stepDown(g, at) === null ? g.next : null;
}

/**
 * ▲ off the top of this water into the one it goes on from: on the last entry of the line, with nothing above. That is
 * the entry holding the part that meets it (`waterGroup` puts that part last; `mergeNav` keeps its entry last), except
 * where the live salmon joins the top part with the mouth's and a piece that does not join stands apart (the whole main
 * stem one entry, a side channel another): the joined entry is the mouth's, first, and (T766) ▲ past the last entry is
 * still the cross — never a step into the next water that no ▲ reaches.
 */
export function crossUp(g: WaterGroup, at: number): NavCross | null {
  return g.prev && at === g.parts.length - 1 ? g.prev : null;
}

/** Whether more than one part of `item` is in the group (then a part is named by its short name). */
const manyOf = (g: WaterGroup, i: number) => g.parts.filter((q) => q.item === g.parts[i]!.item).length > 1;

/** A part's name on the map: its own name where its water has several parts, else its water's name. (T517, owner
 *  2026-11-09) The name is composed from the entry's two end tokens by the ONE name function (`spanName`, `ends.ts`) —
 *  a part's, or a span the live salmon joins (its first piece's lower end to its last piece's upper end). */
export function partName(g: WaterGroup, i: number): string {
  const placed = placeName(g, i);
  if (placed !== null) return placed;
  return manyOf(g, i) ? entryName(g, i) : entry(g, i).itemName;
}

/** (T1191) Where the release ships the place facts (`display.areas` and every part's `place`): the entry's name as the
 *  one place composer says it over its water's entries (`composeNames`); null: a release without them. */
function placeName(g: WaterGroup, i: number): string | null {
  const p = entry(g, i);
  if (!g.areas) return null;
  const mine = g.parts.map((q, k) => [q, k] as const).filter(([q]) => q.item === p.item);
  if (!mine.every(([q]) => q.place)) {
    throw new Error(`water map: ${p.itemName} has a part with no place facts in a release that ships them`);
  }
  return nameEntries(p.itemName, mine.map(([q, k]) => ({ key: k, piece: { fact: q.place!, lo: q.lo, hi: q.hi, km: q.km ?? null } })),
                     g.ends, g.areas).get(i)!;
}

/** Entry `i`'s own name, composed from its ends (`spanName`): what `partName` says where its water has several parts. */
function entryName(g: WaterGroup, i: number): string {
  const p = entry(g, i);
  // (T1140, owner 2026-11-25 17:31: "The data's own label (Recommended)") a part with no ends of its own (side channels
  // only, in no one area): the release's own words for it — never the bare water name, never a number
  if (p.lo === null && p.hi === null && p.pieces.length === 1 && p.said) return p.said;
  // a joined entry is a span (`last`); one part, its own. (T1196, owner 2026-11-26) a joined span with no end of its own
  // (side channels only): the plain count, "3 side channels"
  if (p.pieces.length < 2) return spanName(g.ends, p.itemName, p);
  return spanName(g.ends, p.itemName, p, p, p.side ? WATER_MAP_WORDS.sideChannels(p.pieces.length) : undefined);
}

/** Entry `i` of the group; an index it does not have throws (a caller's defect, never a guessed part). */
function entry(g: WaterGroup, i: number): NavPart {
  const p = g.parts[i];
  if (!p) throw new Error(`water map: no part ${i} in a group of ${g.parts.length}`);
  return p;
}

/** The water a part belongs to, said beside it where the water has several parts (else nothing). */
export function itemNote(g: WaterGroup, i: number): string {
  return manyOf(g, i) ? g.parts[i]!.itemName : "";
}

/** (T517, owner 2026-11-09) A boundary's words: the end token its two parts share, said by the release's `display.ends`
 *  (`endWords`, the one end resolver — the place's name alone: T780 keeps a cut's confidence out of them); null: no named
 *  place (no token) — the mark is drawn with no words. */
export function markLabel(g: WaterGroup, m: NavMark): string | null {
  return m.token === null ? null : endWords(g.ends, m.token, "hi");
}

/**
 * (T997 round 2, owner 2026-11-22: "why does it even need to show both? Like dyke gates is different then 23m below? Only
 * need boundaries for highlighted section.") THE PART'S OWN TWO ENDS ON THE MAP: the placed mark at its lower end (`lo`)
 * and at its upper end (`hi`), each said as the part's name says it (`spanName`: `endWords(lo, "lo")` → `endWords(hi,
 * "hi")`), so the map's two labels are the two halves of the bar's "Dyke gates → 208th Street". A mark is an end of
 * part `at` when it carries the part's end token and meets the part on that side (`at` above it for the lower end, `at`
 * below it for the upper end); where two do (the Skeena's part 1 meets parts 2 and 5 at two marks 4.2 km apart with the
 * same token), the one toward the next part in the water's one line (`stepDown` / `stepUp`), else the first. Null: no
 * placed mark carries that end (the mouth — its own mark, `mouthLabel` —, a source, a part with no ends). A mark 23 m
 * away with other words (the Nicomekl's "23 m below the Nicomekl floodgates dam") is not this part's end: a ring alone.
 */
export function partEnds(g: WaterGroup, at: number): {
  readonly lo: { readonly ix: number; readonly words: string } | null;
  readonly hi: { readonly ix: number; readonly words: string } | null;
} {
  const p = entry(g, at);
  const end = (side: "lo" | "hi") => {
    const token = side === "lo" ? p.lo : p.hi;
    if (token === null) return null;
    const meets = (m: NavMark) => (side === "lo" ? m.up.includes(at) : m.down === at);
    const ixs = g.marks.flatMap((m, ix) => (m.token === token && m.lon !== null && m.lat !== null && meets(m) ? [ix] : []));
    if (!ixs.length) return null;
    const next = side === "lo" ? stepDown(g, at) : stepUp(g, at);
    const toNext = next === null ? undefined
      : ixs.find((ix) => (side === "lo" ? g.marks[ix]!.down === next : g.marks[ix]!.up.includes(next)));
    return { ix: toNext ?? ixs[0]!, words: endWords(g.ends, token, side) };
  };
  return { lo: end("lo"), hi: end("hi") };
}

/** The section ids of the current part (`selected`) and of the group's other parts (`water`). */
export function navSections(g: WaterGroup, at: number): { selected: readonly number[]; water: readonly number[] } {
  return {
    selected: entry(g, at).sids,
    water: g.parts.flatMap((p, i) => (i === at ? [] : p.sids)),
  };
}

/** A box around a point, about `km` across — for a part the builder wrote no box for. */
function around([lon, lat]: readonly [number, number], km = 1): Bbox {
  const dLat = km / 111.32 / 2, dLon = dLat / Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}

/** Where the camera frames part `i`: its box, else a kilometre around its midpoint; null when neither is stored. */
export function partBounds(g: WaterGroup, i: number): Bbox | null {
  const p = entry(g, i);
  return p.box ?? (p.mid ? around(p.mid) : null);
}

/**
 * (T688) THE FRAME OF A WHOLLY TIDAL WATER: the union of its tidal pieces' boxes (a piece with no box: a kilometre around
 * its midpoint). A wholly tidal water lists no part, so no `WaterGroup` holds a frame for it; its map is framed from the
 * release's own `part_geo` rows, the same ones a part's frame is read from. Null: neither is stored.
 */
export function geoBounds(geo: readonly { readonly box: Bbox | null; readonly mid: readonly [number, number] | null }[]): Bbox | null {
  let out: Bbox | null = null;
  for (const g of geo) {
    const b = g.box ?? (g.mid ? around(g.mid) : null);
    if (!b) continue;
    out = out ? [Math.min(out[0], b[0]), Math.min(out[1], b[1]), Math.max(out[2], b[2]), Math.max(out[3], b[3])] : b;
  }
  return out;
}

/** The whole group's frame: the union of its parts' frames. */
export function groupBounds(g: WaterGroup): Bbox | null {
  let out: Bbox | null = null;
  for (let i = 0; i < g.parts.length; i += 1) {
    const b = partBounds(g, i);
    if (!b) continue;
    out = out ? [Math.min(out[0], b[0]), Math.min(out[1], b[1]), Math.max(out[2], b[2]), Math.max(out[3], b[3])] : b;
  }
  return out;
}

/**
 * The water map's words, whole (composed here so a test pins the finished string, AGENTS rule 33). The step buttons'
 * chevrons are the icon set's (`collapse` / `expand`), drawn by the button beside these words (T186, Q162): no glyph is
 * typed into a word.
 */
export const WATER_MAP_WORDS = {
  down: "Downstream",
  up: "Upstream",
  /** Down / up into ANOTHER water (`water_continue`): the button says where it goes (owner 2026-10-21 late). */
  downInto: "Downstream into",
  upInto: "Upstream into",
  lowest: "Lowest part",
  highest: "Highest part",
  /** The big button, by the view it opens: (T2100, owner 2026-12-28 "A: Conditions") the tab the water was opened from.
   *  (T688) A wholly tidal water has no parts: its bar names it as tidal and opens its page (the tidal card). */
  show: (view: "regs" | "conditions" | "info", what: "part" | "water") =>
    `Show ${view === "info" ? "facts" : view === "regs" ? "regulations" : view} for this ${what}`,
  tidal: "Tidal water",
  thisPart: "This part",
  /** The ⤢ button framing the whole water; the noun is `waterNoun`'s (T116): "Whole river", "Whole wetland". */
  whole: (noun: string) => `Whole ${noun}`,
  upstreamSide: "Upstream",
  downstreamSide: "Downstream",
  /** A boundary mark, to a screen reader ("Boundary: <its end's words>"; one with no named place: "Boundary"). */
  boundary: "Boundary",
  /** The close button's label; its glyph is the icon set's `close` (N1). */
  close: "Close",
  /** (T150) The list of the water's parts under the map — the header's Parts sheet, moved here. */
  parts: WORDS.PARTS_TITLE,
  /** (T150) The list's toggle, closed / open, with the count: "Show all 15 parts" / "Hide the list of parts". */
  partsShow: (n: number) => `Show all ${n} parts`,
  partsHide: "Hide the list of parts",
  /** (T1418, owner 2026-12-06 "C") Past 1.3x text the bar is a short card: the parts, the where line, the exit and the
   *  report go behind this row, so the map and the steps stay in view. */
  more: "More about this water",
  /** (T875) A water of one part: the toggle's place held by a quiet line, so the bar is the same height on every water
   *  ("This river is one part"; the noun is `waterNoun`'s, as ⤢'s). */
  partsOne: (noun: string) => `This ${noun} is one part`,
  /** (T1140, owner 2026-11-25: "\"<water> outside B.C.\" (Recommended)") a part of the water outside B.C. */
  outside: (water: string) => `${water} outside B.C.`,
  /** (T1196, owner 2026-11-26: "Plain \"Side channel\" / \"3 side channels\" (Recommended)") side channels with no
   *  named end, joined into one entry: the plain count. */
  sideChannels: (n: number) => (n === 1 ? "Side channel" : `${n} side channels`),
  /** (T2101, owner 2026-12-28, ui-read-11: these words) (T1679, owner 2026-12-23: no line at all where only the access differs) (T1140) Under the Regulations and Conditions heads of a part whose water has others with
   *  other rules (`entryPlaces` `differs`): opens the Map with the list of parts open. No part is ever numbered (owner
   *  2026-11-25: "there should be no partt x of n nameas anywhewre in the app"). */
  partsOthers: "Other parts have different rules",
  /** (T150) A row's mark: the part the map (and the Regulations view) is on. */
  partsHere: "✓",
  /** The mouth's link into the water it flows into: "Flows into Vedder River" (the screen draws the chevron, T1395). */
  exit: (name: string) => `Flows into ${name}`,
  /** (T345) The mouth meets TIDAL water: said, not linked (owner 2026-10-31: "we aren't doing tidal"). */
  exitTidal: (name: string) => `Flows into the tidal ${name}`,
  /** (T985, owner 2026-11-21) The words on the map at the mouth: "Flows into Vedder River" (a label, not a link). */
  mouth: (name: string) => `Flows into ${name}`,
  /** (T985) The mouth's mark, to a screen reader ("Mouth: Flows into Vedder River"). */
  mouthA11y: "Mouth",
  loading: "Loading the parts of this water",
  /** No release to read the parts from, or it could not be read: the map is drawn, unlit. */
  unavailable: "The app cannot show the parts of this water",
} as const;

/**
 * (T1140, owner 2026-11-25 evening: "Drop the repeat (Recommended)") A PART'S NAME UNDER ITS WATER'S: where the water's
 * name is already said just above it (the Regulations and Conditions heads' name row, the map bar's line), a part named
 * "<water> <words>" ("Squamish River inside Baynes Island Ecological Reserve") is shown by its words alone, capitalised
 * ("Inside Baynes Island Ecological Reserve"); the full name stays in lists and for screen readers. Any other name is returned
 * as it is: the data's own label, the water's own name, and EVERY part named by its two ends ("<lower> → <upper>") — even
 * one whose first end begins with the water's name ("Skeena River Ecological Reserve boundary → …" is a place, not a repeat).
 */
export function nameUnder(water: string, name: string): string {
  // (T1140 proposal) "Noons Creek: Turner Creek (Port Moody)": under the water, "Turner Creek (Port Moody)"
  if (water && name.startsWith(`${water}: `)) return name.slice(water.length + 2);
  if (!water || !name.startsWith(`${water} `) || name.includes(" → ")) return name;
  const rest = name.slice(water.length + 1);
  return rest ? rest[0]!.toUpperCase() + rest.slice(1) : name;
}

/** The line over the part's name on the map's bar: the water the part is of ("Chilliwack River"; a split lake's area,
 *  its own water). (T925, owner 2026-11-20: "It says part 1 of 1 should just say whole water") a water of one part is the
 *  whole water. (T1140, owner 2026-11-25: "there should be no partt x of n nameas anywhewre in the app") NO COUNT: a part
 *  is said by its name (`partName`), the bar's next line. */
export function partWhere(g: WaterGroup, i: number): string {
  return g.parts.length === 1 ? WATER_MAP_WORDS.whole("water") : itemNote(g, i) || entry(g, i).itemName;
}

/** (T150) A row of the parts list as a screen reader says it: its name ("Vedder Crossing Bridge → Tamihi Rapids
 *  Bridge"), then its water's where the list holds several waters (a split lake's areas). (T1140) Never a number. Whether
 *  it is the part shown is the row's checked state, not words. */
export function partRowAria(g: WaterGroup, i: number): string {
  const name = partName(g, i), note = new Set(g.parts.map((p) => p.item)).size > 1 ? itemNote(g, i) : "";
  return note && name !== note ? `${name}, ${note}` : name;
}

/** (T1347) The kind of water a part is of ("stream", "lake", "wetland"): a lake has no up or down to step along. */
export function partKind(g: WaterGroup, i: number): string {
  return entry(g, i).kind;
}

/** The ⤢ button: frame the whole river (or lake), or — while it is framed — back to this part. */
export function wholeLabel(g: WaterGroup, i: number, whole: boolean): string {
  return whole ? wholeAria(g, i, whole) : `⤢ ${wholeAria(g, i, whole)}`;
}

/** The ⤢ button as a screen reader says it (no glyph): "Whole river", "Whole lake", "This part". */
export function wholeAria(g: WaterGroup, i: number, whole: boolean): string {
  if (whole) return WATER_MAP_WORDS.thisPart;
  return WATER_MAP_WORDS.whole(waterNoun(entry(g, i).kind, "page"));
}

/** (T875) The parts row of a water of one part: "This river is one part", "This lake is one part". */
export function onePartLabel(g: WaterGroup, i: number): string {
  return WATER_MAP_WORDS.partsOne(waterNoun(entry(g, i).kind, "page"));
}

/** Up / down into another water, on the button and to a screen reader alike: "Upstream into Chilliwack River". */
export function crossLabel(dir: "up" | "down", c: NavCross): string {
  return `${dir === "up" ? WATER_MAP_WORDS.upInto : WATER_MAP_WORDS.downInto} ${c.name}`;
}

/** The link at the lowest part to the water its mouth flows into — or, where the mouth meets tidal water (T345), the
 *  plain words "Flows into the tidal Fraser River": no link, so no chevron. */
export function exitLabel(e: NavExit): string {
  return e.tidal ? WATER_MAP_WORDS.exitTidal(e.name) : WATER_MAP_WORDS.exit(e.name);
}

/** (T985) The words the map shows at the water's mouth (`NavExit.at`): "Flows into Vedder River", or "Flows into the
 *  tidal Fraser River" where the mouth meets tidal water — the exit's own words without the link's chevron. */
export function mouthLabel(e: NavExit): string {
  return e.tidal ? WATER_MAP_WORDS.exitTidal(e.name) : WATER_MAP_WORDS.mouth(e.name);
}

/** (T985) The mouth's mark, for a screen reader: "Mouth: Flows into Vedder River". */
export function mouthA11y(e: NavExit): string {
  return `${WATER_MAP_WORDS.mouthA11y}: ${mouthLabel(e)}`;
}

/** What a boundary's mark says, for a screen reader. */
export function markA11y(g: WaterGroup, m: NavMark): string {
  const w = markLabel(g, m);
  return w === null ? WATER_MAP_WORDS.boundary : `${WATER_MAP_WORDS.boundary}: ${w}`;
}
