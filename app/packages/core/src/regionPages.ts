/**
 * (T1152) THE WEBSITE'S REGION PAGES (`/region/1` to `/region/8`), IN WORDS: the number first, as people search for it
 * ("region 2 fishing regulations"), then the book's name. One page holds both of the book's halves of Region 7 (7A, 7B).
 */
import { REGION_NAMES } from "./offline";

export const REGION_PAGE_WORDS = {
  region: (n: number, name: string) => `Region ${n} ${name}`,
  both: (a: string, b: string) => `${a} and ${b}`,
  /** (owner 2026-12-22: "try to funnel people to click the open map button") over the map button, the page's first thing */
  mapHead: "For the best experience, use the map",
  mapBody: "See which waters are open, tap any river or lake for its rules, and check river levels.",
  /** under the search box, second to the map */
  orFind: "Or find a water by name here, or in the lists below.",
} as const;

/** "Region 1 Vancouver Island"; Region 7's page says both its names. A number with no page throws. */
export function regionPageName(n: number): string {
  const name = n === 7 ? REGION_PAGE_WORDS.both(REGION_NAMES["7a"]!, REGION_NAMES["7b"]!) : REGION_NAMES[String(n)];
  if (!name) throw new Error(`no region page ${n}`);
  return REGION_PAGE_WORDS.region(n, name);
}
