# T1631 — Play rejected 1.0.0 for Misleading Claims: the full description must list every source

Status: DONE — 2ea1532da, a599120f1; the description names every source and says it is not a government app; owner pastes it in Play Console

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1631 | Play rejected 1.0.0 for Misleading Claims: the full description must list every source | DONE | 2ea1532da, a599120f1 | — |

Source: owner 2026-12-18, the Play notice for 1.0.0, verbatim in part: "Insufficient Sources Provided
Your app's description statement makes it seem like there are more than one source of information used without listing
all of them." and "Identify and provide in your description a clear, official, valid and functional source(s) for all of
the government information(s) shared in your app." and "Include in the description of your app an easy-to-see disclaimer
stating that the app doesn't represent a government entity." Area: "Full description". Owner, verbatim: "how do we
update this and send it again quicklhy?"

## Cause
- The old description listed three sources (BC Synopsis, DFO salmon, Water Survey of Canada), but it also named river
  forecasts, parks, ecological reserves, First Nations reserve lands and run timing without their sources.
- The disclaimer sat at the very end.

## Fix (`app/store-listing/full-description.txt`)
- "NOT A GOVERNMENT APP" comes right after the two opening lines. It says the app does not represent any government
  entity and keeps the one non-affiliation sentence (`tools/not-affiliated.test.ts`).
- The "SOURCES" block names each government source with its link: the Synopsis and in-season changes, DFO, Water Survey
  of Canada, BC River Forecast Centre, Freshwater Atlas, BC Data Catalogue, BC Parks and the four city stream layers. The
  other sources are named too (OpenStreetMap, Protomaps, Open-Meteo, Salmon Explorer, Canadian Wildlife Federation),
  and the in-app Sources and licences page is named for the full list. Taken from `core/src/sources.generated.ts`.
- Feature text is shorter to fit: 3,997 of 4,000 characters.
- Review (W69, 2026-12-18) fixes: DFO NuSEDS (run timing), BC Geographical Names, fish stocking records and the four
  city links added; BC Parks links its site (bcparks.ca), not its API; line 5 no longer says every source is listed.

## Proved
- `tools/store-listing.test.ts` and `tools/not-affiliated.test.ts` pass (33), `test_appstore_page_from_one_source.py` passes,
  `play-listing-push.py --plan --no-shots` reads it.
- Not verified: whether Play accepts it. That is known only after the owner sends it for review.
