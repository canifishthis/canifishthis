/**
 * (T1733) A SEARCH ROW'S STATUS WITH DFO'S CLOSURES. The status index rolls a water up from the rule book alone, while the map also
 * paints the stretches a DFO "Finfish closure" shuts to all fishing that day (`finfishDayLabels`, map `statusInput`): a river the map drew
 * closed end to end had a row that said "Its own rules". A row reads its water's sections the same way: closed when each one is closed by
 * the book or by DFO, else the book's own roll-up.
 */
import { noPublicAccess } from "./access";
import { finfishDayLabels, SALMON_MAP_STATUSES, salmonBankLabels, salmonChainStatus, salmonDayIndex, salmonLabel, type SalmonFacts, type SalmonMapStatus } from "./salmon";
import { statuslessProfiles, statusOn, waterStatusOn, type WaterStatus } from "./status";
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

/** The profiles with no status on any day (`statuslessProfiles`), kept for the last index: every row of a list asks for the same. */
let lastAway: { index: StatusIndex; away: ReadonlySet<number> } | null = null;
const awayOf = (index: StatusIndex): ReadonlySet<number> => {
  if (lastAway?.index !== index) lastAway = { index, away: statuslessProfiles(index) };
  return lastAway.away;
};

/** What a row wears in the Salmon view: the answers the map draws the water's stretches in. */
export type SalmonDot = SalmonMapStatus | "no_access";

/**
 * (T1734) THE SALMON VIEW'S DOTS: each different answer the map paints the water's stretches in that day, once, in the key's order. A
 * river part open and part closed has both: one of them alone would be wrong somewhere on it. A one-bank place's answer is one of
 * them: the map draws half the line in it. A stretch in no-access land is drawn as that unless DFO shuts it to all fishing, and it is a
 * dot only when the whole water is so. Tidal water and water outside B.C. have no colour on that map (T1671), so they give no dot.
 */
export function salmonDotsOn(index: StatusIndex | null, sections: readonly number[], facts: SalmonFacts, on: Date): readonly SalmonDot[] {
  const day = salmonDayIndex(on), labels = shutOn(facts, on), banks = salmonBankLabels(facts);
  const reached = sections.filter((s) => labels.has(salmonLabel(facts, s)) || !noPublicAccess(index?.access ?? null, s));
  if (sections.length > 0 && reached.length === 0) return ["no_access"];
  const away = index === null ? null : awayOf(index);
  const coloured = index !== null && away?.size ? reached.filter((s) => !away.has(index.profileOf(s) ?? -1)) : reached;
  const has = new Set(coloured.flatMap((s) => {
    const bank = banks.get(s);                                 // its side, then the bank place's own chain: "Ls42"
    return [facts.chainOf(s), ...(bank ? [Number(bank.slice(2))] : [])].map((chain) => salmonChainStatus(facts, chain, day));
  }));
  return SALMON_MAP_STATUSES.filter((s) => has.has(s));
}
