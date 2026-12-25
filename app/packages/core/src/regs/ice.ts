/**
 * (T1944, owner 2026-12-24, q-words-103: "Yes, from November to April") NO ICE FISHING, SAID AT THE TOP IN WINTER. On 88 lakes the
 * book says "No Ice Fishing". The ban stood only far down the page, under Methods, while the top said "Open". In the months
 * a lake can have ice the words stand by the game fish's answer. The lake stays open: only the way of fishing is banned.
 *
 * The ban is the gear frame's own (`GearAnswer.ways`), for the day shown. Nothing here decides a rule: this file chooses the
 * months in which it is said at the top.
 */
import { gearAnswer } from "./gear";
import type { RegsInputs } from "./inputs";
import { WORDS } from "./words";

/** The months the words stand at the top: November to April. */
const ICE_MONTHS: ReadonlySet<number> = new Set([11, 12, 1, 2, 3, 4]);

/** "No ice fishing" on a day of the ice months when a rule in force bans it here; null on any other day or water. A way banned
 *  for another reason (`why`: fly fishing only) is not said here: that water has its own words. */
export function iceBanOf(inp: RegsInputs): string | null {
  if (!ICE_MONTHS.has(inp.day.month)) return null;
  const way = gearAnswer(inp)?.ways.find((w) => w.method === "ice_fishing");
  return way && !way.allowed && way.by && !way.why ? WORDS.NO_ICE_FISHING : null;
}
