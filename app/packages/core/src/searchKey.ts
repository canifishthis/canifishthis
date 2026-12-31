/**
 * (T114) THE SEARCH KEY — the one answer to "does this query match this water's name or alias?".
 *
 * Lower-case, accents off, apostrophes gone, whitespace collapsed: "Barrière Lake" → "barriere lake",
 * "Children's Fishing Pond" → "childrens fishing pond". It is what the ranking compares (`rankWaters`), and it is what
 * the bundle STORES: the pipeline writes `item.name_key` / `alias.alias_key` by the same rule
 * (`pipeline/common/search_key.py`), and both SEARCH queries filter on those columns with `searchKey(query)`. Before,
 * the SQL filtered the raw name with LIKE (case-folding ASCII only) while the ranking folded accents, so "barriere"
 * never reached the ranking and "childrens" never found the pond.
 *
 * ONE RULE, TWO LANGUAGES: `pipeline/common/search_key_cases.json` is the fixture table both sides are tested against
 * (`app/tools/search-key-parity.test.ts`, `pipeline/tests/test_search_key.py`). Change the rule here and there
 * together, with a case.
 */
export function searchKey(s: string): string {
  if (PLAIN.test(s)) return s.toLowerCase();
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
}
/** A name of plain letters and figures with single spaces: nothing to fold but its case (the fast way, the same answer; most names are). */
const PLAIN = /^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/;

/** `searchKey`, each name worked out once: for lists that ask the same names again at every key press (thousands of waters for "lake"). */
export function nameKey(s: string): string {
  let k = KEYS.get(s);
  if (k === undefined) { if (KEYS.size >= KEYS_MAX) KEYS.clear(); KEYS.set(s, k = searchKey(s)); }
  return k;
}
const KEYS = new Map<string, string>();
/** More than a release has names (about 23,000 with the towns). */
const KEYS_MAX = 40_000;
