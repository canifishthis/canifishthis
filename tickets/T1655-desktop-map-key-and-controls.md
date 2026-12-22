# T1655 — Desktop map: narrow key, + / − the rail's size, bare Esri badge, slow-line card with a close

Status: OPEN — built to the owner's picks (PR to land)

(Renumbered from T1637 on 2026-12-22: main had taken T1637 for a test-bed ticket. Commits before then say T1637.)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1655 | Desktop map: narrow key, + / − the rail's size, bare Esri badge, slow-line card with a close | OPEN | — | PR to land |

Release: this release
Affects: web app

## Owner (2026-12-19)
"make sure desktop doesnt have this issue. key can easily fit below. also desktop maybe should always have key open and in top
right or something? idk. thoughts? i now desktop has changed some already also second image shows i dont like how +/- buttons are
different size to other map controls."
"powered by esri in satellite also should have no white background"
"slow connection also is badddd on desktop"
Round 1 (key top right; slow card under search) answered: "for desktop map. could we not have key being skinnier on desktop then ?
also i dont like any of the options for it u sent" / "the slow connection banner needs a way to dismiss too i think" / "no i want other
examples i clicked those to dismiss selections".

Q1 round 2 (narrow key: A bottom right beside the day tiles, B bottom left, C top right): Dawson 2026-12-19 picked
"A: Bottom right, beside tiles (Rec.)" (built).
Q2 round 2 (slow line: A card under search, B card beside search, C strip; all with a close): Dawson 2026-12-19 picked
"B: Card beside search" (built).

## Built (the owner's picks)
- **+ / −** (`map/src/web/controls.css`): MapLibre's stack is 44 px, the rail's frame (`line2`), hairline (`line`) and 3 px lift,
  16 px from the right and 8 px under the bar; `MapRail` `RAIL_BELOW_ZOOM` / `RAIL_RIGHT_ZOOM` follow it. New chrome tokens
  `line`, `line2` (`mapChrome`, `--map-line`, `--map-line2`).
- **Esri badge** (`MapCredits`): bare words in ink with `PrintedCredit`'s paper halo, no box or frame (web and phone: one component).
- **Key, Q1 A** (`FootLine` `KeyOver`, `deskKeyBeside`; `MapKey` `DESK_KEY_WIDTH`): a desktop's open key is 320 px at most and stands
  at the bottom right BESIDE the centred card (day tiles) where 260 px or more is free; else over it (the Facts runs card).
- **Slow line, Q2 B** (`MapNotices` `noticesBesideSearch`, `NetBanner card`): on a desktop a card in the top row, beside the search field.
- **Close** (`@app/ui` `useNetBannerClosed`, every layout): the slow-line bar has the offline bar's close X; it stays closed while the
  line stays slow, and is said again once the line was good (offline the same as T1470).

## Proof
Shots on staging data at 1512 x 804 and 1280 x 720 (project files `desktop-map-key/`). Phone layouts untouched (desktop class
only), except the Esri badge, which is shared: phone shot left for the Mac's release pass.

## Test on the Mac
Release pass: satellite on a phone, "Powered by Esri" bare over imagery.
