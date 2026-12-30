/**
 * (T1793, owner 2026-12-22: "they are 2 different rulesets... Can have no salmon but yes game fish. Not vise versa theo game fish
 * closure means salmon closed too.") A WATER'S TWO ANSWERS ON A DAY, GAME FISH AND SALMON, from one place.
 *
 *   game fish   the rule book's day (the status index), and DFO's "Finfish closure" over it: DFO closes ALL fishing there, trout too
 *   salmon      DFO's day (the salmon file's chain, the live feed composed in it), with the book's own closures already in the chain
 *
 * Each has its own rules and neither is worked out from the other. That a stretch closed to all game fish is closed to salmon too is in the
 * data (the pipeline puts a book closure first in the chain, a Finfish closure is a salmon verdict); `tools/both-answers.test.ts` holds it.
 *
 * WHO READS WHAT. A stretch: `sectionAnswers`. A search row: `waterAnswers`. The map colours thousands of stretches by label, so it takes the
 * same two readings as label sets (`dayProfiles`, `salmonDayProfiles`, `finfishDayLabels`). A page and its fish, in the app and on the
 * website, take DFO's words and dates of the page's stretches (`finfishOfSections`, `closeForFinfish`). A Finfish closure itself is read in one
 * place under all of them (`finfishWords`, salmon.ts). The same test asks every one of them about the same water and day.
 */
import { noPublicAccess } from "./access";
import { finfishDayLabels, SALMON_MAP_STATUSES, salmonBankLabels, salmonChainStatus, salmonDayIndex, salmonLabel, salmonTbd, SALMON_WORDS, type SalmonFacts, type SalmonMapStatus } from "./salmon";
import { statuslessProfiles, statusOn, waterStatusOn, type WaterStatus } from "./status";
import type { StatusIndex } from "./statusIndex";
import { wallIso } from "./day";
import { WORDS } from "./regs/words";
import { SOURCE_WORDS } from "./glance";
import { salmonTone, stripTone, type Tone } from "./tone";

/** What the Salmon view draws a stretch in. */
export type SalmonDot = SalmonMapStatus | "no_access";

/** One stretch's two answers on a day. */
export interface SectionAnswers {
  /** what the Rules map draws it in: closed by the book or by DFO, else no public access, else the book's; null: no status there */
  readonly gameFish: WaterStatus | null;
  /** the rule book's answer alone */
  readonly book: WaterStatus | null;
  /** DFO closes all fishing here today; never of tidal water, whose page and map say neither open nor closed */
  readonly byDfo: boolean;
  /** what the Salmon map draws it in: one answer, or two where the banks differ; [] where that map has no colour (tidal, outside B.C.) */
  readonly salmon: readonly SalmonDot[];
}

/** The day's closed chain labels, kept for the last facts and day: every row of a list asks for the same. */
let last: { facts: SalmonFacts; on: string; shut: ReadonlySet<string> } | null = null;
const shutOn = (facts: SalmonFacts, on: Date): ReadonlySet<string> => {
  const key = wallIso(on);
  if (last?.facts !== facts || last.on !== key) last = { facts, on: key, shut: new Set(finfishDayLabels(facts, on)) };
  return last.shut;
};

/** The profiles with no status on any day (`statuslessProfiles`), kept for the last index. */
let lastAway: { index: StatusIndex; away: ReadonlySet<number> } | null = null;
const awayOf = (index: StatusIndex): ReadonlySet<number> => {
  if (lastAway?.index !== index) lastAway = { index, away: statuslessProfiles(index) };
  return lastAway.away;
};

/** Whether DFO shuts any stretch in B.C. to all fishing on the day: only then does a row need its water's sections. */
export const finfishOn = (facts: SalmonFacts | null, on: Date): boolean => facts !== null && shutOn(facts, on).size > 0;

/** `index` null: no book answer was loaded; `facts` null: no salmon was (then `salmon` is [], and DFO closes nothing we know of). */
export const sectionAnswers = (index: StatusIndex | null, facts: SalmonFacts | null, section: number, on: Date): SectionAnswers =>
  answersOf(index, facts, on)(section);

/** One day's reader: what is the same for every stretch is worked out once. */
function answersOf(index: StatusIndex | null, facts: SalmonFacts | null, on: Date): (section: number) => SectionAnswers {
  const labels = facts && shutOn(facts, on), banks = facts && salmonBankLabels(facts), away = index && awayOf(index), day = salmonDayIndex(on);
  // (T1671) tidal water and water outside B.C.: neither map colours it, DFO's closure or not
  const uncoloured = (section: number): boolean => index !== null && away!.has(index.profileOf(section) ?? -1);
  const salmonAt = (section: number): readonly SalmonMapStatus[] => {
    if (!facts || uncoloured(section)) return [];
    const bank = banks!.get(section);                                              // its side, then the bank place's own chain: "Ls42"
    const own = salmonChainStatus(facts, facts.chainOf(section), day), other = bank ? salmonChainStatus(facts, Number(bank.slice(2)), day) : own;
    return own === other ? (own === null ? [] : [own]) : SALMON_MAP_STATUSES.filter((s) => s === own || s === other);
  };
  return (section) => {
    const book = statusOn(index, section, on), byDfo = labels !== null && !uncoloured(section) && labels.has(salmonLabel(facts!, section));
    // both maps draw DFO's closure over no-access land too
    const barred = !byDfo && noPublicAccess(index?.access ?? null, section);
    return { gameFish: byDfo ? "closed" : barred ? "no_access" : book, book, byDfo, salmon: facts === null ? [] : barred ? ["no_access"] : salmonAt(section) };
  };
}

/**
 * A WHOLE WATER'S TWO ANSWERS, as a search row wears them (T1733, T1734). `sections`: the water's own (`Water.sections`).
 *
 * Game fish: closed when each stretch is closed by the book or by DFO, else the book's own roll-up. (The status index rolls a water up
 * from the book alone, so a river the map drew closed end to end had a row that said "Its own rules".) Where DFO shuts nothing, no-access
 * land and a stretch with no status do not decide a water the book answers for; a water it gives no status needs every stretch shut.
 *
 * Salmon: each different answer the map paints its stretches in, once, in the key's order: a river part open and part closed has both, as one of
 * them alone would be wrong somewhere on it. No public access is a dot only when the whole water is so.
 */
export function waterAnswers(index: StatusIndex | null, item: string, sections: readonly number[], facts: SalmonFacts | null,
                             on: Date): { readonly gameFish: WaterStatus | null; readonly salmon: readonly SalmonDot[] } {
  const all = sections.map(answersOf(index, facts, on)), book = waterStatusOn(index, item, on);
  const decide = book === null ? all : all.filter((a) => a.byDfo || (a.gameFish !== "no_access" && a.book !== null));
  const shut = index !== null && decide.some((a) => a.byDfo) && decide.every((a) => a.byDfo || a.book === "closed");
  const has = new Set(all.flatMap((a) => a.salmon));
  return { gameFish: shut ? "closed" : book,
           salmon: has.size === 1 && has.has("no_access") && all.every((a) => a.salmon.length) ? ["no_access"] : SALMON_MAP_STATUSES.filter((s) => has.has(s)) };
}

/** (T2101, owner 2026-12-28, ui-read-2 "A: Both answers") the one word of a list row that no page has: salmon has more than one answer along the part. */
export const PART_WORDS = { differs: "Differs",
  /** (T2125) a part, or a spot's water, that the book closes from noon (`closesAtNoon`): today */
  noon: "Open today until noon",
  /** (T2144) the same on another day the reader picked */
  noonThatDay: "Open until noon" } as const;

/** One answer under a part's name: whose it is ("Salmon"), what it is ("Closed"), and its colour. */
export interface PartAnswer { readonly fish: string; readonly word: string; readonly tone: Tone }

/**
 * (T2101) A PART'S TWO ANSWERS, as its row in the list of parts says them: what its own page says that day (`tools/both-answers.test.ts`).
 *
 * Game fish: closed where the page is, by the book for the whole part or by DFO on any stretch of it (`closeForFinfish`); a part the book
 * closes for some hours alone is open, as its page says. Salmon: DFO's answer; "Differs" where the stretches, or the two banks of one, do not
 * have the same; "To be determined" where DFO has not set it (T882), "Check DFO" where its file gives none. [] is no answer, where the word alone would be wrong: tidal water, water outside B.C.,
 * open water nobody may enter, or that the book closes to some anglers, on one side of the channel or in some part of it (`notForAll`, `regs/caveats.ts`
 * `openNotForAll`), and any stretch an in-season notice in force covers (`noticed`): the notice is the Province's words, never read as an answer.
 */
export function partAnswers(index: StatusIndex, facts: SalmonFacts, sections: readonly number[], on: Date,
                            notForAll: boolean, noticed: ReadonlySet<number>, /** (T2125, T2144) the book closes the part from noon that day: is it today, or another day */ noon: "today" | "that day" | null = null): readonly PartAnswer[] {
  if (sections.some((s) => noticed.has(s))) return [];
  const all = sections.map(answersOf(index, facts, on)), closed = all.some((a) => a.byDfo) || (all.length > 0 && all.every((a) => a.book === "closed"));
  if (!closed && (notForAll || all.some((a) => a.book === null) || all.every((a) => a.gameFish === "no_access"))) return [];
  const dots = new Set(all.flatMap((a) => a.salmon).filter((s) => s !== "no_access"));
  const salmon = closed ? "closed" : dots.size > 1 ? "varies" : [...dots][0] ?? "check";
  const word = salmon === "varies" ? PART_WORDS.differs
    : salmon === "check" && salmonTbd(facts, sections.map((s) => facts.chainOf(s)), salmonDayIndex(on)) ? SALMON_WORDS.tbd.status : SALMON_WORDS.status[salmon];
  return [
    { fish: SOURCE_WORDS.game, word: closed ? WORDS.STRIP_CLOSED : noon ? (noon === "today" ? PART_WORDS.noon : PART_WORDS.noonThatDay) : WORDS.STRIP_OPEN, tone: stripTone(closed ? "closed" : "open") },
    { fish: SOURCE_WORDS.salmon, word, tone: salmonTone(salmon) },
  ];
}

/** A row of the list as a screen reader says it: its name, then its answers. */
export const partSays = (name: string, answers: readonly PartAnswer[]): string => [name, ...answers.map((a) => `${a.fish} ${a.word}`)].join(", ");
