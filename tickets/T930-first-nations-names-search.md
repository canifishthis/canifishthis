# T930 — First Nations names in search, added to name_variants.json (future)

Status: OPEN — back in the catalogue (owner 2026-12-04, T1412: "T930 … could maybe get a different state?"); was: POSTPONED (deferred, owner 2026-11-19: after the bathymetry map, stocked lakes, charts etc.; T200/T201/T634).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T930 | First Nations names as search names in name_variants.json (hand list of big waters, then BC Geographical Names) (owner) | OPEN | — | all (Claude); see the catalogue (T1412) |

Source: owner 2026-11-19 20:34 (main chat). After T926 (4) was dropped (the curated file holds no First Nations names), asked
"How would we get the first Nations names otherwise?"; offered four sources (BC Geographical Names; OpenStreetMap
`name:*` tags; a short hand list of the big waters; the Nations' own place-name maps, which need their permission).
Owner, verbatim: "Add ticket to do that in future and add to name_variants JSON in future".

## Work
1. A short hand list first: the well-known names of the big waters, each with a public citation, e.g. Stó:lō = Fraser
   River, Xsan = Skeena River, Lisims = Nass River, Quw'utsun = Cowichan River, Tŝilhqox Biny = Chilko Lake (already in a
   note), Sts'ailes = the Chehalis/Harrison area (also the Nation's name: say which water, or leave it out).
2. Then BC Geographical Names (BCGNIS, Open Government Licence – BC): its official First Nations names and the alternate /
   former names it keeps beside them, matched by GNIS id to the waters.
3. Every name lands in `data/curated/waters/name_variants.json` as a PROPOSAL (rule: everything added is a proposal), with
   its own `source` (e.g. `first_nations_list`, `bcgnis`), the citation in `note`, and `display: false`: a search name
   only; the name shown on the map and cards does not change. Names as sourced, never respelled (diacritics, glottal
   stops and combining marks kept; search folds them, T926 no-accent forms).
4. Not here: the Nations' own atlases / FirstVoices maps (need each Nation's permission; only if the owner asks).

## Acceptance
Each added name finds its water in the top results (the T926 probe); `searchIndex.test.ts` pins Stó:lō -> Fraser River
and one BCGNIS name; no ranking change for exact English names; owner reviews the proposals before they are accepted.

Depends: T926 (search folding of "'", ":" and combining marks). Size: S (list) + M (BCGNIS). Owner: reviews the proposals.

## Owner 2026-11-19
- 20:38, verbatim: "We will make t930 defered until after bathy map and stocky and charts etc..". Starts after T200
  (stocked lakes), T201 / T634 (depth maps and charts) ship.
- 23:56, verbatim: "We could add first Nation names to the main rivers now if we want and they are easy to find with a good open
  source". Checked the same minute (read-only): Wikidata (CC0) gives none of 20 main rivers a native-language name
  (P1559) or alternate label (the one hit, Wiwek̓a̱m, is the city of Campbell River); BC Geographical Names holds one name
  per river record ("Stó:lō" finds nothing; adopted Indigenous names only where the Province adopted them, e.g.
  Tŝilhqox Biny = Chilko Lake, already in our names). So no structured open source holds them; the only route is the
  hand list with citations (Wikipedia prose, CC BY-SA, or the Nations' own published pages), i.e. step 1.
- After that check (question batch): "Keep deferred (Recommended)". T930 stays POSTPONED as above.
