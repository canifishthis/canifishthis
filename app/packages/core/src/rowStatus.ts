/**
 * (T1733) A SEARCH ROW'S STATUS WITH DFO'S CLOSURES. The status index rolls a water up from the rule book alone, while the map also
 * paints the stretches a DFO "Finfish closure" shuts to all fishing that day (`finfishDayLabels`, map `statusInput`): a river the map drew
 * closed end to end had a row that said "Its own rules". A row reads its water's sections the same way: closed when each one is closed by
 * the book or by DFO, else the book's own roll-up.
 */
import { noPublicAccess } from "./access";
import { finfishDayLabels, salmonLabel, type SalmonFacts } from "./salmon";
import { statusOn, waterStatusOn, type WaterStatus } from "./status";
import type { StatusIndex } from "./statusIndex";
import { wallIso } from "./day";

/** The day's closed chain labels, kept for the last facts and day: every row of a list asks for the same. */
let last: { facts: SalmonFacts; on: string; shut: ReadonlySet<string> } | null = null;
const shutOn = (facts: SalmonFacts, on: Date): ReadonlySet<string> => {
  const key = wallIso(on);
  if (last?.facts !== facts || last.on !== key) last = { facts, on: key, shut: new Set(finfishDayLabels(facts, on)) };
  return last.shut;
};

/** Whether DFO shuts any stretch in B.C. to all fishing on the day: only then does a row need its water's sections. */
export const finfishOn = (facts: SalmonFacts | null, on: Date): boolean => facts !== null && shutOn(facts, on).size > 0;

/** `sections`: the water's own (`Water.sections`). */
export function waterStatusWithDfo(index: StatusIndex | null, item: string, sections: readonly number[], facts: SalmonFacts | null,
                                   on: Date): WaterStatus | null {
  const book = waterStatusOn(index, item, on);
  if (index === null || facts === null || book === "closed") return book;
  const labels = shutOn(facts, on), shut = (s: number) => labels.has(salmonLabel(facts, s));
  // the map draws DFO's closure over no-access land and tidal water too. Where DFO shuts nothing, no-access land is drawn as that and a
  // stretch with no status as none, so neither decides a water the book answers for; a water it gives no status needs every one shut
  const decide = book === null ? sections : sections.filter((s) => shut(s) || (!noPublicAccess(index.access, s) && statusOn(index, s, on) !== null));
  return decide.some(shut) && decide.every((s) => shut(s) || statusOn(index, s, on) === "closed") ? "closed" : book;
}
