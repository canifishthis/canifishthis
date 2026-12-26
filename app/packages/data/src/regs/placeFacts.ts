/**
 * (T1191 + T1425) THE PLACE FACTS, AS PYTHON WROTE THEM (pipeline `deliver/answers/place/facts.py`, spec
 * `tickets/T1191-files/place-fact.md` v1): facts only, never words — the one composer (`@app/core` `place/`) says them.
 *
 *   water `part_place` (item_ord, part_ix, j)   one row per part: `PartPlaceFact`
 *   water static `display.areas`                {area id: `AreaWords`}, every area id the rows name
 *   core `item_place` (item_ord, j)             the point of every search water whose name another shares: [lon, lat]
 *
 * ADDITIVE in water/3 and core/1: a release cut before them has none, and the readers say null (or an empty map) —
 * never a made-up fact. A fact of another version, or one that is not the spec's shape, is a damaged release (thrown).
 */
import { RegsStoreError } from "./errors";

export type PlaceShape = "stem" | "side" | "piece" | "outside" | "tidal";
export type AreaKind = "eco_reserve" | "national_park" | "provincial_park" | "wma" | "no_access" | "chilkoot" | "other";

/** An area a part lies in: `whole`, or `part` (only where the area's rule binds it); `binds` the area's rule there. */
export interface PlaceArea {
  readonly a: string;
  readonly in: "whole" | "part";
  readonly binds: "closes" | "rules" | null;
}

/** Why a part stands apart: a side part's reason not to fold into its host; a stem part's `area` (named "Inside …"). */
export type PlaceWhy =
  | { readonly kind: "area"; readonly a: string }
  | { readonly kind: "drains"; readonly w: string }
  | { readonly kind: "tidal" }
  | { readonly kind: "outside" }
  | { readonly kind: "access" };

/** One part's place fact (`part_place.j`, v 1). */
export interface PartPlaceFact {
  readonly v: 1;
  readonly shape: PlaceShape;
  /** side: its channels (>= 1); 0 otherwise */
  readonly ch: number;
  readonly areas: readonly PlaceArea[];
  readonly why: readonly PlaceWhy[];
  /** (T1759) stem: the areas that close another part lying inside it, between its own two ends; absent: none */
  readonly around?: readonly string[];
  /** an end that is also a region line: its region code(s) ("7A", "5|7A"); null otherwise */
  readonly rb: { readonly lo: string | null; readonly hi: string | null };
}

/** An area's words (`display.areas`): its kind, its long name (the map's label) and its short form. */
export interface AreaWords {
  readonly kind: AreaKind;
  readonly long: string;
  readonly short: string;
}

/** One water's place facts: by part_ix, and the words of every area they name. */
export interface PartPlaces {
  readonly parts: ReadonlyMap<number, PartPlaceFact>;
  readonly areas: Readonly<Record<string, AreaWords>>;
}

const SHAPES: readonly string[] = ["stem", "side", "piece", "outside", "tidal"];
const KINDS: readonly string[] = ["eco_reserve", "national_park", "provincial_park", "wma", "no_access", "chilkoot", "other"];
const WHY: readonly string[] = ["area", "drains", "tidal", "outside", "access"];

const damaged = (what: string) => new RegsStoreError("damaged", `place facts: ${what}`);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";

/** A `part_place.j` value, held to the spec (v 1); anything else throws (a damaged release). */
export function parsePartPlace(j: unknown, where = "part_place"): PartPlaceFact {
  const f = typeof j === "string" ? (JSON.parse(j) as unknown) : j;
  if (!isObj(f) || f.v !== 1) throw damaged(`${where} is not a v1 fact`);
  if (typeof f.shape !== "string" || !SHAPES.includes(f.shape)) throw damaged(`${where} has shape ${String(f.shape)}`);
  if (typeof f.ch !== "number" || !Number.isInteger(f.ch) || f.ch < 0) throw damaged(`${where} has ch ${String(f.ch)}`);
  if (!Array.isArray(f.areas) || !Array.isArray(f.why) || !isObj(f.rb)) throw damaged(`${where} lacks areas, why or rb`);
  const areas = f.areas.map((x): PlaceArea => {
    if (!isObj(x) || typeof x.a !== "string" || (x.in !== "whole" && x.in !== "part")
        || !(x.binds === null || x.binds === "closes" || x.binds === "rules")) throw damaged(`${where} has an area ${JSON.stringify(x)}`);
    return { a: x.a, in: x.in, binds: x.binds };
  });
  const why = f.why.map((x): PlaceWhy => {
    if (!isObj(x) || typeof x.kind !== "string" || !WHY.includes(x.kind)) throw damaged(`${where} has a why ${JSON.stringify(x)}`);
    if (x.kind === "area") {
      if (typeof x.a !== "string") throw damaged(`${where} has an area why with no area`);
      return { kind: "area", a: x.a };
    }
    if (x.kind === "drains") {
      if (typeof x.w !== "string") throw damaged(`${where} has a drains why with no water`);
      return { kind: "drains", w: x.w };
    }
    return { kind: x.kind as "tidal" | "outside" | "access" };
  });
  if (!strOrNull(f.rb.lo) || !strOrNull(f.rb.hi)) throw damaged(`${where} has rb ${JSON.stringify(f.rb)}`);
  if (f.around !== undefined && !(Array.isArray(f.around) && f.around.length && f.around.every((a) => typeof a === "string")))
    throw damaged(`${where} has around ${JSON.stringify(f.around)}`);
  return { v: 1, shape: f.shape as PlaceShape, ch: f.ch, areas, why, ...(f.around ? { around: f.around as string[] } : {}),
           rb: { lo: f.rb.lo, hi: f.rb.hi } };
}

/** The static `display.areas`, held to the spec; anything else throws. */
export function parseAreaWords(j: unknown): Readonly<Record<string, AreaWords>> {
  if (!isObj(j)) throw damaged("display.areas is not an object");
  const out: Record<string, AreaWords> = {};
  for (const [a, w] of Object.entries(j)) {
    if (!isObj(w) || typeof w.kind !== "string" || !KINDS.includes(w.kind) || typeof w.long !== "string"
        || typeof w.short !== "string") throw damaged(`display.areas ${a} is ${JSON.stringify(w)}`);
    out[a] = { kind: w.kind as AreaKind, long: w.long, short: w.short };
  }
  return out;
}

/** One water's facts from its `part_place` rows and the areas' words; every area a fact names must have its words. */
export function partPlacesOf(rows: readonly { part_ix: unknown; j: unknown }[], areas: Readonly<Record<string, AreaWords>>,
                             itemOrd: number): PartPlaces {
  const parts = new Map<number, PartPlaceFact>();
  for (const r of rows) {
    const ix = Number(r.part_ix);
    const f = parsePartPlace(r.j, `part_place ${itemOrd}/${ix}`);
    for (const a of [...f.areas.map((x) => x.a), ...(f.around ?? []), ...f.why.flatMap((x) => (x.kind === "area" ? [x.a] : []))])
      if (!(a in areas)) throw damaged(`part_place ${itemOrd}/${ix} names ${a}, not in display.areas`);
    parts.set(ix, f);
  }
  const used = new Set([...parts.values()].flatMap((f) => [...f.areas.map((x) => x.a), ...(f.around ?? [])]));
  const own: Record<string, AreaWords> = {};
  for (const a of [...used].sort()) own[a] = areas[a]!;
  return { parts, areas: own };
}

/** `item_place.j` -> [lon, lat] (v 1); anything else throws. */
export function parseItemPoint(j: unknown, where = "item_place"): readonly [number, number] {
  const f = typeof j === "string" ? (JSON.parse(j) as unknown) : j;
  if (!isObj(f) || f.v !== 1 || !Array.isArray(f.pt) || f.pt.length !== 2 || !f.pt.every((x) => typeof x === "number" && Number.isFinite(x)))
    throw damaged(`${where} is not a v1 point`);
  return [f.pt[0] as number, f.pt[1] as number] as const;
}
