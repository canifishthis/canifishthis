/**
 * (T2026, Dawson 2026-12-25: "The map keeps about a third of the window. The list still opens with the river.") THE OPEN LIST OF PARTS UNDER AN
 * UPRIGHT PHONE'S MAP. The list was up to 232 px whatever was left: 19 px of map on an iPhone in Safari (390 x 664). The map has its share first and
 * the list what is left, two names at least; the bar's button stays in view. Where that is short, the report link waits until the list is shut.
 */
/** What the bar holds beside its open list (px): the toggle, the steps, "Show regulations"; and the report link under them. */
export const BAR_BESIDE_LIST = 192, BAR_REPORT = 48;
export const LIST_MAX = 232, LIST_MIN = 96;
const LIST_GOOD = 132;   // three names of one line
/** An area under this height has no room for a bar under a map at all: the short card that scrolls (as a low window's, T1687). */
export const BAR_AREA_MIN = 384;

export function partsRoom(areaH: number, windowH: number): { list: number; report: boolean } {
  const bar = areaH - Math.min(windowH / 3, areaH - BAR_BESIDE_LIST - LIST_MIN);
  const report = bar - BAR_BESIDE_LIST - BAR_REPORT >= LIST_GOOD;
  return { list: Math.round(Math.min(LIST_MAX, Math.max(LIST_MIN, bar - BAR_BESIDE_LIST - (report ? BAR_REPORT : 0)))), report };
}
