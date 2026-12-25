/**
 * (T1882, r42-along-1, owner 2026-12-24: yes) A RIVER'S RULE ON ITS SIDE CREEK. A river's row can hold for the creeks that flow into it
 * (`via` trib), and its rule can name a place on the river: "No angling (from a boat) — downstream of adult counting fence". The
 * creek has no fence, so the line names the river first: "No angling (from a boat): Babine River’s side creeks, downstream of
 * adult counting fence". A rule that names no place, and a rule on the river itself, keep their words (as does a label
 * that does not end its words with the stored place: none in the release, `labels.compose` joins them). So does a rule whose
 * book row starts with another water than the one it is named by (`firstNamed`): the row "Atnarko/Bella Coola Rivers" is
 * named "Bella Coola River", and its boat rule is the Atnarko's.
 */
import type { RuleView } from "./inputs";
import { poss } from "./decidedWords";
import { clean } from "./names";
import { WORDS } from "./words";

/** Does the row's id ("r6:zymoetz_copper_river@6-9") start with the first word of the name its rules carry ("Zymoetz River")? */
const firstNamed = (entryId: string, name: string): boolean => {
  const first = /[a-z0-9]+/.exec(name.toLowerCase())?.[0];
  return !!first && entryId.slice(entryId.indexOf(":") + 1).split("_")[0] === first;
};

export function sideCreekLabel(r: RuleView): string {
  const said = clean(r.export.label), where = clean(r.export.parts?.where), river = r.export.prov.entry_name;
  if (r.via !== "trib" || !where || !river || !firstNamed(r.export.entry_id, river)) return said;
  const at = said.indexOf(` — ${where}`);
  return at < 0 ? said : said.slice(0, at) + WORDS.SIDE_CREEKS(poss(river), where) + said.slice(at + 3 + where.length);
}
