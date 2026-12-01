/**
 * (T1332) THE INFO CARD'S MAP COLOURS WITHOUT THE MAP: the reach shades and the marks' ink and paper, as the map draws
 * them (`info-marks.ts`), for the card's key. Its own file so `colours.ts` (the map's values without the map) stays light.
 */
import { colour } from "./chrome";

/** The key's swatch colours for the reach shades, in this theme (the card's legend draws the line it names). */
export function reachKeyColours(theme: string): { dark: string; light: string } {
  return { dark: colour(theme, "color.reach.both"), light: colour(theme, "color.reach.farther") };
}

/** The mark ink and paper, and (T1354) a possibly private mark's grey, in this theme (the card's key draws a mark as
 *  the map does). */
export function infoMarkColours(theme: string): { ink: string; paper: string; grey: string } {
  return { ink: colour(theme, "color.info.mark"), paper: colour(theme, "color.info.mark.text"),
           grey: colour(theme, "color.info.mark.private") };
}
