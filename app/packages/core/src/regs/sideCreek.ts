/**
 * (T1882, r42-along-1, owner 2026-12-24: yes) A RIVER'S RULE ON ITS SIDE CREEK. A river's row can hold for the creeks that flow into it
 * (`via` trib), and its rule can name a place on the river: "No angling (from a boat) — downstream of adult counting fence". The
 * creek has no fence, so the line names the river first: "No angling (from a boat): Babine River’s side creeks, downstream of
 * adult counting fence". A rule that names no place, and a rule on the river itself, keep their words (as does a label
 * that does not end its words with the stored place: none in the release, `labels.compose` joins them).
 */
import type { RuleView } from "./inputs";
import { poss } from "./decidedWords";
import { clean } from "./names";
import { WORDS } from "./words";

export function sideCreekLabel(r: RuleView): string {
  const said = clean(r.export.label), where = clean(r.export.parts?.where), river = r.export.prov.entry_name;
  if (r.via !== "trib" || !where || !river) return said;
  const at = said.indexOf(` — ${where}`);
  return at < 0 ? said : said.slice(0, at) + WORDS.SIDE_CREEKS(poss(river), where) + said.slice(at + 3 + where.length);
}
