# T1720 — Drinking water areas: the bylaw's no-fishing rule on the waters themselves

Status: OPEN — built in the cloud; waits for the data build and the owner's pick of words.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1720 | Drinking water areas: the bylaw's no-fishing rule on the waters themselves | OPEN | — | PR 1181: the Mac's build and binding diff before merge, the owner's pick (A, B or C), the pictures on a phone |

Release: next release
Affects: data

The code, data and tests are ready for the next release's one data build. If they are not merged in time, that build does not
wait for them: this moves to the release after.

## Why
About 50 waters in the Capilano, Seymour and Coquitlam watersheds and the Greater Victoria Water Supply Area say "No public
access", and still read Open with keep limits. Seen on staging `r-82fc4a03690c` on 2026-12-22: Capilano Lake, "Open", trout and char
"4 a day". Two bylaws forbid fishing there. The areas and their access notice stay as they are; the rule is added on top.

## Sources (each closure in the data carries its document, section, link and words)
- **Metro Vancouver.** Greater Vancouver Water District Water Supply Areas Protection Bylaw No. 268, 2026, section 59:
  https://metrovancouver.org/boards/Water/WAT-2026-01-21-AGE.pdf#page=42 (maps: PDF pages 46 to 48). "A person must not fish, take
  fish, or attempt to take fish by any method in the water supply areas unless in accordance with a written authorization and
  appropriate provincial and federal permitting." Passed on January 30, 2026: minutes in
  https://metrovancouver.org/boards/GVWD/WD-2026-02-27-AGE.pdf, PDF page 8. This is the board's copy; the signed copy was not found.
- **Greater Victoria.** Capital Regional District Water Supply Area Regulations Bylaw No. 1, 2000 (Bylaw No. 2804), section 33 (it was
  section 32 until Bylaw No. 4753): https://www.crd.ca/media/file/2026-05-20agendapkgrwsc#page=40 (map: PDF page 45). "No person shall
  fish or take fish or attempt to take fish by any method in the water supply area, except by written permission of the General
  Manager." Bylaw 4753 was adopted on June 10, 2026: https://www.crd.ca/media/file/2026-06-10minutesrb, item 8.9.

## The change
- `pipeline/regs/local_closures.py` holds a second shape: every water of one area (it held one whole water). Five rows: the
  three watersheds, Cornett Lakes (mostly inside the bylaw's map, outside every area the app draws), and Greater Victoria.
- `authority.place` says the kind of place (`city_park`, `water_supply`), so the app never calls a watershed a "City park".
- Salmon: a local closure on a water DFO lists said "Closed to all fishing by the B.C. Synopsis". It now names the authority, its
  bylaw and section, and links its page.
- The areas' outlines were laid over the bylaws' own maps: half the line is within 4 to 6 m, and no named water changes side.
- Left out by name (the edge only clips them): Phyllis Creek 0.04 km, Houlgate Creek 0.13 km, Old Wolf Creek 0.03 km.
- Left out until T1721: the Sooke River (the bylaw closes about 1.8 km of it below the dam) and Waugh Creek (about 0.9 km of
  its 10.8). The app's cut holds a creek by its edge, so the rule would have closed 8.7 km and 7 km outside the area. The second
  review found this. Three creeks with no name still close past the line, about 1.9, 1.4 and 0.5 km (T1721).
- `python -m pipeline.regs.local_closures --outside <bundle.sqlite>` lists every section closed mostly outside the land.
- No other city or regional rule is added here. Those wait for the owner to go through the city rules report.

An app older than this (1.1.0 and before) shows "City park" beside the line until it is updated; the rest reads right.

## Done when
- On the Mac: the build beside live, and the binding diff moves only waters inside the four areas, plus Cornett Lakes.
- On the Mac: `--outside` on that build lists only the creeks with no name above. Any other row is taken out by name first.
- Capilano Lake and Sooke Lake read closed all year, with the bylaw and its link. The Seymour, Coquitlam and Capilano rivers keep
  their own rows below the areas.
- The `salmon` file's size gate passes (new places join the chains).

## Owner
- [x] 2026-12-22 — "Should the app show these waters as closed, with the bylaw as the reason?" Answer (findings page): yes.
  Note, verbatim: "Make sure proper source is there"
- [x] 2026-12-22 — The rule on top of the access notice. Verbatim: "No we just need to add the rule to the waterbodies too on top of access"
- [x] 2026-12-22 — Sources, and no other city rules yet. Verbatim: "Make sure we source the place we found closures too also we aren't doing other municipal closures yet?
  Because some had weirdness or conflicts I remember"
- [ ] 2026-12-22 — The words on a closed water. Recommendation: A. A: "The Greater Vancouver Water District closes the Capilano
  Water Supply Area:" and the bylaw's words. B: "No fishing in the Capilano Water Supply Area. This is a Greater Vancouver Water
  District bylaw." C: "No fishing in the Capilano Water Supply Area. The Greater Vancouver Water District bylaw says:" and the
  bylaw's words. Each with the small label "Drinking water area". A is built (it follows his pick for Lost Lagoon, T1512).
