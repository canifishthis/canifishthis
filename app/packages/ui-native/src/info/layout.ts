/**
 * (T1332, owner: "needs to be good for bad eyes too"; T1401, owner 2026-12-04 "A: plain names, tight boxes") THE INFO
 * CARD'S TEXT-SIZE LAYOUT: how many answer tiles stand in a row at the phone's text size. Two a row, and one a row at the
 * largest text size, so a tile's words wrap inside it and are never cut. A short last row keeps its half width. Nothing
 * else on the card is laid out by the text size: its words wrap, and its month cells carry no text.
 */
export const TILE_COLUMNS = { normal: 2, largest: 1 } as const;

/** the text size (the phone's font scale) from which the tiles go one a row */
export const LARGEST_TEXT = 1.5;

export function tileColumns(fontScale: number): 1 | 2 {
  return fontScale >= LARGEST_TEXT ? TILE_COLUMNS.largest : TILE_COLUMNS.normal;
}

/** a tile's width as a share of the row, under the row's gap: 2 → 48 % (a lone last tile keeps it), 1 → whole */
export const TILE_WIDTH = { 1: "100%", 2: "48%" } as const;
