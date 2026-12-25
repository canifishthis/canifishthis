/**
 * (T216) The words of "How this was decided", the angler's explanation (story.ts): the layer heads, what each rule did
 * today, and why — in plain words. Verbatim, frozen; spread into ALL_WORDS (words.ts) so the no-hand-facts test knows
 * them. No imports: words.ts imports this file.
 */
import { RULE_BOOK } from "../sourceNames";
/** (T892) a water's possessive: "Twin Lakes’", "Kootenay River’s" */
export const poss = (name: string): string => (/s$/i.test(name) ? `${name}’` : `${name}’s`);
/** (T907 round 2, owner 2026-11-19 ~12:27 "Drop the repeat") the water a tributary line names: `poss`, except a name
 *  already ending in "Tributaries" says it once ("Lake Revelstoke's Tributaries" -> "Lake Revelstoke’s"), Python's
 *  `trout/words.py` `whose_tributaries` word for word */
const whoseTribs = (name: string): string => {
  const base = name.replace(/(?:^|\s+)tributaries$/i, "");
  if (base === name || !base.trim()) return poss(name);
  const m = /(?:['’]s|s['’])$/.exec(base);
  return m ? base.slice(0, m.index) + (m[0].endsWith("s") ? "’s" : "s’") : poss(base);
};

export const DECIDE = Object.freeze({
  INTRO: "The rule closest to this water comes first. This water’s own rules come before the region’s base rules.",
  ANSWER: "The answer {day}: ",
  TWO_REGIONS: (a: string, b: string) => `This stretch is in ${a} and ${b}, so both regions’ rules apply here.`,
  TIDAL: "This is tidal water. Fisheries and Oceans Canada’s tidal rules apply here. The B.C. rules below do not apply.",

  // layer heads (a step per level, as the ladder's; T190: one per region)
  L_PROVINCE: "Base rules for all of B.C.",
  L_REGION: (name: string) => `Base rules for the region: ${name}`,
  L_AREA: (name: string) => `Rules for this area of the region: ${name}`,
  L_DOWN: (name: string) => `Rules for the streams that flow into ${name}`,
  L_WATER: (name: string) => `This water’s own rules: ${name}`,
  L_WATER_IN: (name: string, region: string) => `This water’s own rules: ${name} (${region} table)`,
  L_LISTED: (name: string) => `Rules for a listed water that includes this one: ${name}`,
  L_FEDERAL: "Exceptions: federal law",
  L_PARTS: "Exceptions: on part of this water only",

  // what each rule did today
  V_DECIDES: "Sets the answer",
  V_APPLIES: "Also applies",
  V_LOWER: "Lowers the limit",
  V_CAP: "Limits some fish",
  V_OVERRIDDEN: "Replaced",
  V_SAME: "Says the same",
  V_LIFTED: "Lifted here",
  V_MOOT: "Not used {day}",
  V_UNNEEDED: "Not needed here",

  // why it decides (T1343 review, owner 2026-12-04 "A: reason only"): the step shows "{verdict}. {why}", so a why starts
  // with the reason and never says the verdict again ("Sets the answer. A closure sets the answer." was the repeat)
  WHY_CLOSED: "A closure wins over any limit that lets you keep fish.",
  WHY_RELEASE: "Release-only wins over any limit that lets you keep fish.",
  WHY_OWN: "This water’s own rule wins over the region’s rule.",
  WHY_DOWN: (name: string) => `${name}’s rules cover the streams that flow into ${name}.`,
  WHY_AREA: "This area’s rule wins over the region-wide rule.",
  WHY_BASE: "No rule on this water changes the base rule. The base rule is used.",
  WHY_CONTAINS: "The overall daily limit: these fish count toward it.",
  WHY_NARROWS: "A lower limit for this kind of water. When two limits apply, the stricter one wins.",
  WHY_ALSO: "This rule and the limit both apply.",
  WHY_FLOOR: "A size rule, on top of the daily limit.",
  WHY_LIMIT: "A smaller cap inside the daily limit: these fish count toward the total, but no more than this.",
  WHY_MORE: "No other rule replaces this rule.",
  WHY_POSSESSION: "How many you may have at once, counting fish kept on earlier days.",

  // why it lost: `who` is the rule that beat it, named by its level
  OV_CLOSURE: (who: string) => `${who} is a closure. A closure wins over an opening.`,
  OV_RELEASE: (who: string) => `${who} says release. Release-only wins over a limit that lets you keep fish.`,
  OV_OWN: (who: string) => `${who} is used instead. A water’s own rule wins over the region’s rule.`,
  OV_AREA: (who: string) => `${who} is used instead. A rule for a smaller area wins over the region-wide rule.`,
  OV_REGION: (who: string) => `${who} is used instead. The region’s rule wins over the B.C.-wide rule.`,
  OV_FEDERAL: (who: string) => `${who} is used instead. Federal law wins over a B.C. rule.`,
  OV_STRICTER: (who: string) => `${who} is stricter. The stricter rule wins.`,
  SAME: (who: string) => `${who} says the same. Nothing changes.`,
  LIFT_OWN: (who: string) => `${who} lifts this rule here. A water’s own rule wins over the region’s rule.`,
  LIFT: (who: string) => `${who} lifts it here.`,
  MOOT: (who: string) => `${who} already sets the answer for these fish {day}.`,
  UNNEEDED: (who: string) => `${who} already covers these fish.`,

  // who: a rule named by its level
  WHO_OWN: (name: string) => `${name}’s own rule`,
  WHO_AREA: (name: string) => `The rule for ${name}`,
  WHO_REGION: (name: string) => `The ${name} rule`,
  WHO_BC: "The B.C.-wide rule",
  WHO_FEDERAL: "Federal law",
  WHO_ABOVE: "A rule above",

  // where a rule holds
  WHERE_PART: (part: string) => `Only on part of this water: ${part}.`,
  WHERE_FEDERAL: "Federal law: it applies over the B.C. rules.",
  WHERE_DFO: `Set by Fisheries and Oceans Canada (DFO), not the ${RULE_BOOK}.`,
  WHERE_BY: "The rule used instead: ",
  // (T1343 review) "lifted" is any exemption (a size or a quota lift too), so it lifts, never "opens"
  WHERE_LIFTED_BY: "The rule that lifts it: ",

  // (T883, proposal) the one "How this was decided" every fish sheet draws (flow.ts): each step's kicker (who says it),
  // what it did, the closing answer, and the short lists under it
  K_BC: "All of B.C.",
  K_BASE: (name: string) => `${name} · base rule`,
  K_AREA: (name: string) => `${name} · area rule`,
  // (owner 2026-11-18 ~23:40) a rule another water's row carries down to its tributaries says so, never "this water's"
  // (T919 a) a row whose own name already says it is about tributaries ("Lake Revelstoke's Tributaries", "Chilko Lake's
  // tributary streams") is named once, never "… Tributaries · its tributaries"
  K_DOWN: (name: string) => /\btributar(?:y|ies)\b/i.test(name) ? name : `${name} · its tributaries`,
  // (T892) the same fact on the "What you can keep" table's row: under the fish's name, one line
  ROW_DOWN: (names: readonly string[]) => names.length === 1 ? `${whoseTribs(names[0]!)} rule for its tributaries`
    : `${names.slice(0, -1).map(whoseTribs).join(", ")} and ${whoseTribs(names[names.length - 1]!)} rules for their tributaries`,
  K_WATER: (name: string) => `${name} · this water’s rule`,
  K_LISTED: (name: string) => `${name} · listed water`,
  K_FEDERAL: "Federal law",
  K_PART: "Part of this water",
  T_COUNTS: "Counts toward this total",
  T_LOWERS: "Lowers the limit",
  T_CAPS: "A limit inside the total",
  T_SIZE: "Size rule",
  T_ALSO: "Also applies",
  T_YEARLY: "Yearly limit",
  T_DUTY: "Must do",
  T_REPLACED: (who: string) => `Replaced by ${who}`,
  T_LIFTED: (who: string) => `Lifted by ${who}`,
  T_REPLACED_ABOVE: "Replaced by a rule above",
  T_REPLACED_PLAIN: "Replaced",
  T_LIFTED_PLAIN: "Lifted",
  T_SAME: "Says the same",
  T_ORIGIN: (origin: "hatchery" | "wild", tag: string | null) => `${origin === "wild" ? "Wild ones" : "Hatchery ones"}${tag ? `: ${tag}` : ""}`,
  T_RESTATES: (who: string) => `Says the same as ${who}’s rule`,
  T_MOOT: "Not used {day}",
  T_UNNEEDED: "Not needed here",
  RESULT: "So: ",
  // (T883 item 2, owner 2026-12-16 "B: Python steps + region (Rec.)") a row whose fish were decided by different rules: one
  // rail per set of fish decided alike, each headed by its fish
  FOR_FISH: (names: string) => `For ${names}`,
  // (#1034 review) Python's keep answer (`decided_steps.answer_of`), its plain form: what core's pool line is checked against
  KEEP_HEAD: "Keep up to ",
  KEEP_CHECK: (n: string) => `Keep up to ${n} a day here.`,
  W_DAYS: (days: string) => `${days}: `,
  OTHER: "Other rules",
  QUIET: (n: number) => `Rules that don’t apply here (${n})`,
});
