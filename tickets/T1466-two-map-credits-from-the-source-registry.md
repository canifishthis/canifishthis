# T1466 — The weather and gauge credits come from the source registry, not typed by hand

Status: OPEN — left (Claude): build it; the owner sees the words that change before it merges.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1466 | The weather and gauge credits come from the source registry, not typed by hand | OPEN | — | left (Claude): build; owner sees the words |

Source: T1333 step 3 (owner 2026-11-30: "make sure all sources are formatted the same way and used all the way into
the front end in the same way"; "we should have credits all combine and generate the credits page from the licenses
under rthe hood so they never diverge"). Step 3b's review left two credits typed in their own words; T1333 closed on
2026-12-08 with this split out.

## Where (main, 2026-12-08)
- `app/packages/data/src/spots/weather.ts` `OPEN_METEO_ATTRIBUTION` = "Weather from Open-Meteo.com (CC BY 4.0)" (spot
  words `weatherSource`, `weatherFilledIn`; `app/tools/seo/gauges.ts`). The registry says "Weather data by
  Open-Meteo.com" (`pipeline/common/sources.py` `Credit("weather", ...)`, licence CC-BY-4.0).
- `app/packages/map/src/gaugeDots.ts` `gaugeSource` attribution "Hydrometric data: Environment and Climate Change
  Canada". The registry's row is `Credit("hydat", ...)` (publisher `eccc`, OGL-Canada-2.0).

## Work
Both read their words from `sources.generated.ts` (the registry's generated TS), one credit path. If the registry's
words differ from what shows today, show the owner before/after (web first, then phone) before it merges: CC BY 4.0
needs the licence named, so the composed weather words must still name it.

## Acceptance
No credit string typed in app code outside the generated file (a check-tickets-style guard or a unit test that greps
for it); the spot's weather line and the map's gauge credit read the registry's words.

Depends: none. Size: S. Owner: sees the words. Release: any app build.
