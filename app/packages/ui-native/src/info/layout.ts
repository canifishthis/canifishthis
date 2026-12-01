/**
 * (T1332, owner: "needs to be good for bad eyes too") THE INFO CARD'S TEXT-SIZE LAYOUT: how many answer tiles stand in a row
 * at the phone's text size. Three a row at the default size (the owner's pick), two once the text is a size larger, one at
 * the largest, so a tile's words wrap inside it and are never cut. Nothing else on the card is laid out by the text size:
 * its words wrap, and its month cells carry no text.
 */
export const TILE_COLUMNS = { normal: 3, large: 2, largest: 1 } as const;

/** the text size (the phone's font scale) from which the tiles go two a row, and one a row */
export const LARGE_TEXT = 1.15;
export const LARGEST_TEXT = 1.5;

export function tileColumns(fontScale: number): 1 | 2 | 3 {
  return fontScale >= LARGEST_TEXT ? TILE_COLUMNS.largest : fontScale >= LARGE_TEXT ? TILE_COLUMNS.large : TILE_COLUMNS.normal;
}

/** a tile's width as a share of the row, under the row's gap: 3 → 31 %, 2 → 48 %, 1 → whole */
export const TILE_WIDTH = { 1: "100%", 2: "48%", 3: "31%" } as const;
