/**
 * (T1152) THE WEBSITE'S REGION PAGES (`/region/1` to `/region/8`), IN WORDS: the number first, as people search for it
 * ("region 2 fishing regulations"), then the book's name. One page holds both of the book's halves of Region 7 (7A, 7B).
 */
import { REGION_NAMES } from "./offline";

export const REGION_PAGE_WORDS = {
  region: (n: number, name: string) => `Region ${n} ${name}`,
  both: (a: string, b: string) => `${a} and ${b}`,
} as const;

/** "Region 1 Vancouver Island"; Region 7's page says both its names. A number with no page throws. */
export function regionPageName(n: number): string {
  const name = n === 7 ? REGION_PAGE_WORDS.both(REGION_NAMES["7a"]!, REGION_NAMES["7b"]!) : REGION_NAMES[String(n)];
  if (!name) throw new Error(`no region page ${n}`);
  return REGION_PAGE_WORDS.region(n, name);
}
