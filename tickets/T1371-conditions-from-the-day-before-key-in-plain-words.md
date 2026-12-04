# T1371 — Conditions: "From the day before:" says how the flow changed in words an ESL reader understands

Status: DONE — 59c14bcef (#577).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1371 | Conditions arrows' key: plain words for how the flow changed | DONE | 59c14bcef (#577) | — |

Source: owner, 2026-12-02. The key under the forecast row (T1299, `app/packages/core/src/basinDays.ts` `moveKeyLead`: "From the day before:", then each pair of
arrows and its words; drawn by `ForecastRow.tsx`) uses a phrase an ESL reader may not follow.

## Work
1. Write the lead and each arrow's words in short plain sentences with no idioms (for example "Compared with yesterday:" then "more water", "less water", "same"; the
   words are a PROPOSAL: owner rule, ESL plain, big enough for bad eyes). One place in core; the app and the web read it.
2. Update the tests that pin the old words; show before and after as a picture; ONE question to the owner as whole options.
## Owner
- [x] 2026-12-02 — Pick the plain words for the Conditions arrows' key once the picture is shown.
  Answered 2026-12-04 (T1401 Q6, picture): "A: arrows (Recommended)": ↑ more water, ↑↑ much more, ↓ less water,
  ↓↓ much less, – same, under "Compared with yesterday:". Built in T1401.
## Acceptance
The key says in plain short words that each arrow compares a day with the day before, and what rising, falling and steady mean for the flow.
