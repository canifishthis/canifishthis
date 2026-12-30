/**
 * (T2136, owner 2026-12-29) LAKES THAT GO ON OUTSIDE B.C.: the atlas holds their B.C. part only, so their size and shoreline say "in
 * B.C.", as a river's length does (T1869). A list by hand: a shape that ends at the border does not prove that the lake crosses it.
 */
const IDS: readonly number[] = [
  328961724, 328961736, 328961702, 328961707, 328961745,              // south: Osoyoos, Ross, Koocanusa, Hanging, Judson
  328961732, 328961735, 328961751, 328961703, 328961756, 328961747,   // north: Atlin, Tagish (two shapes), Teslin, Bennett, Morley
  328961727, 328961729, 328961730, 328961706, 328961710,              // north: Laidlaw, Partridge, Munroe, Four Mile, Old Lady
  328961705, 328961713, 328961740, 328961750, 328961763,              // north: Esker, Triangle, McTavish, Barney, Moose Pond
  329328382, 329328384, 328961770,                                    // east: Swan (Tupper), Boundary, Hidden
];
const LAKES: ReadonlySet<string> = new Set(IDS.map((n) => `wbk:${n}`));

/** Whether the lake `item` goes on outside B.C. */
export const lakeLeavesBc = (item: string): boolean => LAKES.has(item);
