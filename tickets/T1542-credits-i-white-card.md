# T1542 — Map credits "i": a white card behind it on every map

Status: DONE — 843671387 — the folded credits "i" on a white card; phone and web pictures in the ticket; merged (#847)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1542 | The folded credits "i" stands on a white card (`chrome.card`) with the ink frame and ink "i", on every map and layer | DONE | 843671387 | — |

Owner 2026-12-11, on the Fraser save window picture (build 53, the "i" circled), verbatim: "Should light mode be white
here too?". Today's "i" is one tone with no fill (ink on the map, white on satellite, T1497/T1504); on the dark grey
around BC in the Fraser save window (Map layer chosen) the ink "i" almost disappears.

Options built on `proposal/0121-r4` (e936aeffa, never merges) and shot on the phone at 360, light mode: Today, A
(white card everywhere), B (white card on the normal map only). Four maps: the Fraser save window, the Rules map over
a park, the Satellite layer, the Facts small map.

## Ask
Build A: in the shared `MapCredits.tsx`, the folded "i" sits on `chrome.card` with the `chrome.ink` frame and "i", on
every ground, satellite included (dark mode: the dark card with the light "i"). Delete the proposal switch. Tokens only;
lands on web MapLibre and phone Mapbox.

## Owner
- [x] 2026-12-11 — Credits "i": Today, A white card everywhere, or B white card on the normal map only? → "A: white card everywhere (Recommended)". The "i" gets a white card with the ink frame on every map, satellite too.

## Built
- `MapCredits.tsx` (both engines): the folded "i" is drawn on `chrome.card` with the `chrome.ink` frame and "i", on every map and
  ground, satellite included; dark theme: the dark card with the light "i". The satellite-only tone (`foldMarkTone`,
  `foldMarkColour`) is deleted; no proposal switch on this branch.
- Test: `MapCredits.render.test.tsx` checks the card, frame and "i" colours on the map and satellite, light and dark.
- Pictures, phone 360 (Mapbox, test-bed scenario `credits-i`): the Fraser save window (Map layer chosen) and the Satellite layer
  map, light and dark: `T1542-files/built-phone-360.jpg`. Web 1280 (MapLibre), the Rules map: `T1542-files/built-web-1280.jpg`.
