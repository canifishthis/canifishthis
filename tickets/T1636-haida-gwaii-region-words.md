# T1636 — A Haida Gwaii water is named "Vancouver Island" in the shared-name line

Status: DONE — cfee430b7; a Haida Gwaii water reads "Haida Gwaii · near <town>" in the shared-name line (#1108)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1636 | A Haida Gwaii water is named "Vancouver Island" in the shared-name line | DONE | cfee430b7 | — |

Release: this release
Affects: both apps

## Owner (2026-12-18)
"how did this happen? (Sandy Creek's subtitle says "Vancouver Island · near Lockeport", but Lockeport is on Haida Gwaii.
) seems like something to fix for 1.1.0"

## Cause
The T1425 shared-name line (`place/compose.ts` `sameNameLinesSteps`) names a water's region by `REGION_NAMES`. The synopsis
prints Haida Gwaii's waters in Region 1 (Vancouver Island), so the region data is right; the words are not. In release
r-b533cb47afd5, 240 waters lie in MUs 6-12 / 6-13 (all region "1"); 90 share a name, so each read "Vancouver Island · near
<Haida Gwaii town>" (Sandy Creek gnis:21190, Mud Bay Creek, Miller Creek, Edwards Creek, ...).

## Fix
One helper, `waterRegionWords(regions, mus)` (`place/compose.ts`): a water whose management units are ALL 6-12 / 6-13 is
"Haida Gwaii"; else the region's name as before. `NamedWater` and `sameNameOfIndex(Steps)` carry the index's `mus`.
`tellApart` is unchanged (it runs per region words). No region data and no pipeline change.

## Checked and left
- Search row and card sub-line: `areaPhrase` says "Region 1 · MU 6-12" (numbers), true as is.
- Web page title / share text: `tools/seo/html.ts` `regionLabel` says "Region N", true as is.
- The Offline maps page names region packs (not a water): left.

## Tests
`compose.test.ts`: "sameNameLines: Haida Gwaii waters say Haida Gwaii ..." (two Sandy Creeks stay apart).
