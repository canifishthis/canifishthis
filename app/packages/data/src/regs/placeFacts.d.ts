export type PlaceShape = "stem" | "side" | "piece" | "outside" | "tidal";
export type AreaKind = "eco_reserve" | "national_park" | "provincial_park" | "wma" | "no_access" | "chilkoot" | "other";
/** An area a part lies in: `whole`, or `part` (only where the area's rule binds it); `binds` the area's rule there. */
export interface PlaceArea {
    readonly a: string;
    readonly in: "whole" | "part";
    readonly binds: "closes" | "rules" | null;
}
/** Why a part stands apart: a side part's reason not to fold into its host; a stem part's `area` (named "Inside …"). */
export type PlaceWhy = {
    readonly kind: "area";
    readonly a: string;
} | {
    readonly kind: "drains";
    readonly w: string;
} | {
    readonly kind: "tidal";
} | {
    readonly kind: "outside";
} | {
    readonly kind: "access";
};
/** One part's place fact (`part_place.j`, v 1). */
export interface PartPlaceFact {
    readonly v: 1;
    readonly shape: PlaceShape;
    /** side: its channels (>= 1); 0 otherwise */
    readonly ch: number;
    readonly areas: readonly PlaceArea[];
    readonly why: readonly PlaceWhy[];
    /** an end that is also a region line: its region code(s) ("7A", "5|7A"); null otherwise */
    readonly rb: {
        readonly lo: string | null;
        readonly hi: string | null;
    };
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
/** A `part_place.j` value, held to the spec (v 1); anything else throws (a damaged release). */
export declare function parsePartPlace(j: unknown, where?: string): PartPlaceFact;
/** The static `display.areas`, held to the spec; anything else throws. */
export declare function parseAreaWords(j: unknown): Readonly<Record<string, AreaWords>>;
/** One water's facts from its `part_place` rows and the areas' words; every area a fact names must have its words. */
export declare function partPlacesOf(rows: readonly {
    part_ix: unknown;
    j: unknown;
}[], areas: Readonly<Record<string, AreaWords>>, itemOrd: number): PartPlaces;
/** `item_place.j` -> [lon, lat] (v 1); anything else throws. */
export declare function parseItemPoint(j: unknown, where?: string): readonly [number, number];
