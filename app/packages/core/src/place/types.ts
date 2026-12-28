/**
 * (T1191, T1425) THE PLACE FACTS, as Python writes them (`tickets/T1191-files/place-fact.md`, v1). Facts only: every word
 * is composed in `compose.ts`, the one composer. A missing fact is a release defect, never a guess (AGENTS 29a).
 */

/** A part's shape: a main-line run, side channels, a lake piece, the water outside B.C., tidal water. */
export type PlaceShape = "stem" | "side" | "piece" | "outside" | "tidal";

/** Whether the area's rule binds the part: closes it, gives it its own rules, or neither. */
export type AreaBinds = "closes" | "rules" | null;

/** One area the part lies in: wholly, or partly (only where the area's rule binds it; a cut area is never "part" for a stream). */
export interface PlaceArea {
  readonly a: string;
  readonly in: "whole" | "part";
  readonly binds: AreaBinds;
}

/** Why a side part is its own part, not folded into the main line beside it (T1191 round 3). */
export type PlaceWhy =
  | { readonly kind: "area"; readonly a: string }
  | { readonly kind: "drains"; readonly w: string }
  | { readonly kind: "tidal" | "outside" | "access" };

/** One part's facts (`part_place.j`). */
export interface PlaceFact {
  readonly v: 1;
  readonly shape: PlaceShape;
  /** side: its channels (>= 1); else 0 */
  readonly ch: number;
  readonly areas: readonly PlaceArea[];
  readonly why: readonly PlaceWhy[];
  /** (T1759) a stem part: the areas that close another part lying inside it, between its own two ends; absent: none */
  readonly around?: readonly string[];
  /** an end that is also a region line: the region code(s) it bounds ("7A", "5|7A"); null otherwise */
  readonly rb: { readonly lo: string | null; readonly hi: string | null };
}

export type AreaKind = "eco_reserve" | "national_park" | "provincial_park" | "wma" | "no_access" | "chilkoot" | "other";

/** `display.areas[id]`: an area's kind and its two forms of words (the short one made once, in Python's one table). */
export interface AreaWords {
  readonly kind: AreaKind;
  readonly long: string;
  readonly short: string;
}

export type AreasTable = Readonly<Record<string, AreaWords>>;
