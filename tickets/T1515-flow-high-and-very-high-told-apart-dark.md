# T1515 — "High" and "Very high" flow colours are told apart in dark mode

Status: IN PROGRESS — left (Claude): device pictures of dark High vs Very high flow colours, on rc.3; merged #803 #814

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1515 | the five flow bands' colours (Very low ... Very high): High and Very high clearly different on the dark theme | IN PROGRESS | PR #814 | Claude: device pictures of dark High vs Very high flow colours, on rc.3 |

Source: owner 2026-12-09 (0.12.0 Play internal, versionCode 52, dark mode), verbatim: "Very high and high look too
similar in dakr mode too".

The bands: `app/packages/core/src/standing.ts` (Very low · Low · Normal · High · Very high, `BAND_SHORT`), drawn on the
Conditions map, its key, the forecast row's tiles and the charts.

What to do:
1. Find the colours for "above" and "much-above" on the dark theme (map lines, key swatches, tiles); measure the
   difference (contrast between the two, and against the dark map) and why they read alike.
2. Options built in the app (AGENTS 34d): 2-4 palettes where every pair of neighbouring bands differs clearly in dark
   and light, for colour-blind readers too (`tools/cvd.test.ts`), shot on the Conditions map, key and tiles. The owner
   picks; one palette for map, key and tiles (W46: one source of the colours).
3. A test that neighbouring bands keep a minimum difference in both themes.

## Owner
- [x] 2026-12-10 — Dark High vs Very high (Q26: A High deeper blue / B Very high near white / C light High + violet Very high / D both) → "A: High deeper blue (Recommended)". A: dark High #2F6FE0 in themes/dark.json; re-run tools/cvd.test.ts.

## Built (0.12.1 sweep, lane L3)
dark `color.flow.f5` (High) is #2F6FE0 in `themes/dark.json`, style rebuilt.
