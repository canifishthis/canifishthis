/**
 * (T1882, r42-along-1, owner 2026-12-24: yes) A RIVER'S RULE ON ITS SIDE CREEK. A river's row can hold for the creeks that flow into it
 * (`via` trib), and its rule can name a place on the river: "No angling (from a boat) — downstream of adult counting fence". The
 * creek has no fence, so the line names the river first: "No angling (from a boat): Babine River’s side creeks, downstream of
 * adult counting fence". A rule that names no place, and a rule on the river itself, keep their words (as does a label
 * that does not end its words with the stored place: none in the release, `labels.compose` joins them). So does a rule whose
 * book row starts with another water than the one it is named by (`firstNamed`): the row "Atnarko/Bella Coola Rivers" is
 * named "Bella Coola River", and its boat rule is the Atnarko's. (T2018) There the river is read from the rule's own words, "No
 * powered boats on Atnarko River, from …": one river, right after "on", that the row is also written for; else the words stay.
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

/** (T2018) The one river of the row that the rule names, and says it is "on"; null: none, or its words name two of the row's rivers. */
function saidRiver(entryId: string, verbatim: string): string | null {
  const row = `_${entryId.slice(entryId.indexOf(":") + 1).split("@")[0]}_`;
  const inRow = (words: string) => row.includes(`_${words.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_`);
  const words = verbatim.split(/[^\p{L}’'-]+/u), isKind = (w: string | undefined) => w === "River" || w === "Creek";
  if (new Set(words.filter((w, i) => isKind(words[i + 1]) && inRow(w))).size !== 1) return null;
  for (let i = words.indexOf("on"); i >= 0; i = words.indexOf("on", i + 1)) {
    const from = words[i + 1] === "the" ? i + 2 : i + 1, kind = words.findIndex((w, k) => k > from && isKind(w)), name = words.slice(from, kind);
    if (kind > 0 && name.every((w) => /^\p{Lu}/u.test(w))) return inRow(name.join(" ")) ? `${name.join(" ")} ${words[kind]!}` : null;
  }
  return null;
}

export function sideCreekLabel(r: RuleView): string {
  const said = clean(r.export.label), where = clean(r.export.parts?.where), named = r.export.prov.entry_name;
  if (r.via !== "trib" || !where || !named) return said;
  const river = firstNamed(r.export.entry_id, named) ? named : saidRiver(r.export.entry_id, clean(r.export.verbatim));
  const at = said.indexOf(` — ${where}`);
  return at < 0 || !river ? said : said.slice(0, at) + WORDS.SIDE_CREEKS(poss(river), where) + said.slice(at + 3 + where.length);
}
