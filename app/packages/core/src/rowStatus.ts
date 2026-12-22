/**
 * (T1733) A SEARCH ROW'S STATUS WITH DFO'S CLOSURES. The status index rolls a water up from the rule book alone, while the map also
 * paints the stretches a DFO "Finfish closure" shuts to all fishing that day (`finfishDayLabels`, map `statusInput`): a river the map drew
 * closed end to end had a row that said "Its own rules". A row reads its water's sections the same way: closed when each one is closed by
 * the book or by DFO, else the book's own roll-up.
 */
import { noPublicAccess } from "./access";
import { finfishDayLabels, SALMON_MAP_STATUSES, salmonChainStatus, salmonDayIndex, salmonLabel, type SalmonFacts, type SalmonMapStatus } from "./salmon";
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
  if (index === null || facts === null || book === null || book === "closed") return book;
  const shut = shutOn(facts, on);
  // a stretch in no-access land is drawn as that, and one the book gives no status (tidal) as none: neither decides the water
  const open = sections.filter((s) => !noPublicAccess(index.access, s) && statusOn(index, s, on) !== null);
  return shut.size > 0 && open.length > 0 && open.every((s) => shut.has(salmonLabel(facts, s)) || statusOn(index, s, on) === "closed") ? "closed" : book;
}

/** What a row wears in the Salmon view: the answers the map draws the water's stretches in. */
export type SalmonDot = SalmonMapStatus | "no_access";

/**
 * (T1734) THE SALMON VIEW'S DOTS: each different answer the map paints the water's stretches in that day, once, in the key's order. A
 * river part open and part closed has both: one of them alone would be wrong somewhere on it. A stretch in no-access land is drawn as that
 * whatever DFO says, and it is a dot only when the whole water is so.
 */
export function salmonDotsOn(index: StatusIndex | null, sections: readonly number[], facts: SalmonFacts, on: Date): readonly SalmonDot[] {
  const day = salmonDayIndex(on), reached = sections.filter((s) => !noPublicAccess(index?.access ?? null, s));
  if (sections.length > 0 && reached.length === 0) return ["no_access"];
  const has = new Set(reached.map((s) => salmonChainStatus(facts, facts.chainOf(s), day)));
  return SALMON_MAP_STATUSES.filter((s) => has.has(s));
}
