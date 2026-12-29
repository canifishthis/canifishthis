# T1722 — National Wildlife Areas: add the five areas and their fishing rules

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1722 | National Wildlife Areas: add the five areas and their fishing rules | IN PROGRESS — merged, in v1.1.0-rc.2 | 0bcc6fbcb | a look on a phone; owner: the colour of the area's tag (## Owner) |

Release: this release
Affects: data

It is in PR 1181 with T1720: both need the same one atlas and tile build.

## They are not national parks
The owner asked. The app has seven national parks and reserves in B.C. (Glacier, Gwaii Haanas, Kootenay, Mount Revelstoke, Pacific Rim,
Southern Gulf Islands, Yoho) and only provincial wildlife management areas. No National Wildlife Area is in it: checked in
`area_closures.json` and in release `r-82fc4a03690c`. The Canadian Wildlife Service runs them, not Parks Canada.

## Sources
- Rules: Wildlife Area Regulations, C.R.C., c. 1609, as rewritten by SOR/2020-256:
  https://gazette.gc.ca/rp-pr/p2/2020/2020-12-09/html/sor-dors256-eng.html. Section 3(1)(b): no person shall "hunt, fish or trap" in a
  wildlife area, unless Schedule I.1 Part VIII lists it. SOR/2026-200 rewords section 3(1) from April 1, 2027; the meaning is the same.
- Outlines: Environment and Climate Change Canada, CPCAD, Open Government Licence - Canada. Copied to
  `data/curated/waters/wildlife_areas.geojson`, 11 units.

## The rules
| area and unit | rule | waters inside |
|---|---|---|
| Columbia: Wilmer, Brisco, Spillimacheen, Harrogate | No fishing (none is listed for it) | Wilmer Creek 2.5 km, Bugaboo Creek's last 0.35 km, Brisco Creek 0.08 km |
| Qualicum: Nanoose Bay, Marshall-Stevenson | No fishing (only Rosewall Creek is listed) | Nanoose Creek's last 0.47 km, Bonell Creek 0.10 km |
| Qualicum: Rosewall Creek | "Sport fishing in designated areas of the Rosewall Creek Unit" | Rosewall Creek 0.55 km |
| Vaseux-Bighorn | "Sport fishing from a non-motorized boat" | Okanagan River oxbows, edge of Vaseux Lake 0.4 ha, Irrigation Creek 1.2 km, Vaseux Creek 0.1 km |
| Widgeon Valley | "Sport fishing from a non-motorized boat" | Widgeon Creek 1.2 km |
| Alaksen | "Sport fishing from a boat in the portion of the Fraser River located in the wildlife area" | No fishing in its ponds. Its part of the Fraser River is tidal: no rule of ours |

All of them: sunrise to sunset only (section 3.1(3); Alaksen has its own hours), and no lead sinkers or jigs under 50 g. Where fishing
is listed it still needs "any applicable federal permit" and B.C.'s own licence and rules.

## The change
- **Outlines.** `wildlife_areas.geojson`, with each unit's `fishing`: `none` or `listed`. Two `area_closures.json` defs read it by `where`:
  `wildlife_areas_closed` and `wildlife_areas_open`. Both cut clean (E30), so a creek carries the rule only inside.
- **Closed units.** Area closures in the shape of T1720, `place` "wildlife_area".
- **Units with fishing.** A third shape in `local_closures.py`, an area's own rules: no angling from shore or from a powered boat (Vaseux-Bighorn,
  Widgeon Valley), no fishing from sunset to sunrise, no lead under 50 g. Each rule quotes its sentence. They add to the book and open
  nothing it closes (`test_a_wildlife_areas_own_rules_add_to_the_book_and_open_nothing`).
- **Rosewall Creek** repeats the rule's words, "Sport fishing in designated areas of the Rosewall Creek Unit", and does not guess where.
- **Left out by name** (mostly outside, Z10): Vaseux Lake, two ponds at Columbia, one at Marshall-Stevenson. Each page says "Partly in <area>. That
  part and its shore have their own fishing rules", with the regulation as the source.
- **Alaksen** is closed: seven ponds, about 18 ha, lie inside it and are not tidal. The build takes tidal water out of every rule.
- **Answers.** A rule that does not close the whole water says "A rule of Environment and Climate Change Canada: …", never "Closed to
  fishing by". The level word is "National Wildlife Area".
- **The page.** Seen on the real screen: a chip said "Closed: <area>" over an open creek (the night closure counted as a whole one; fixed),
  and the lead rule was drawn nowhere. A list "Rules in <area>" now stands under the season bar (`placeRulesOf`).
- **Map look.** A closed unit is drawn as a national park (closed), a unit with fishing as a provincial park. No new colour.
- **Credit.** One row in Sources and one line in NOTICE (Open Government Licence - Canada).

## Not known yet
- Where the "designated areas" of Rosewall Creek are. The regulations do not say; canada.ca refuses our reader.
- Vaseux Lake: only 0.4 of its 279 ha is inside, but 39% of its shore is. The lake keeps its own rules; the note warns about the shore.
- A Widgeon creek that also carries the Pitt River's night hours (an hour later) would stop the build: `calendar.moments` holds one window.
- Not checked in the cloud: the real atlas build. A creek that runs along an outline may stop it at the area-edge gate (G6): each such
  stretch then needs an owner call in `area_edge_calls.json`.

## Done when
- On the Mac: the build beside live, and the binding diff moves only waters inside the eleven outlines.
- On the Mac: Wilmer Creek, Bugaboo Creek's last stretch, Brisco Creek, Nanoose Creek's last stretch and Bonell Creek read closed inside the areas
  and as before outside. Widgeon Creek, Rosewall Creek, Irrigation Creek and Vaseux Creek carry the new rules inside only.
- The independent second review (12 finds, 2026-12-22) is worked in: Alaksen, the lake notes, tighter checks of the rows.
- The owner has picked the words and the look.

## Owner
- [x] 2026-12-22 — "Should the app add these areas and their fishing rules?" Answer (findings page): yes. Note, verbatim: "Are these
  national parks? We have those already? If not we can add"
- [x] 2026-12-22 — Which release. Verbatim: "we want them in this release. same with municipal ones once we go through them"
- [x] 2026-12-22 — "Pick how a creek in a wildlife area lists the area's rules": A list above the fish (recommended, built), B below, C one line.
  Answer, tapped on the card: "A: list above the fish (Rec.)". The level word and the lake note were not on the card: still proposals.
- [ ] 2026-12-22 — On the picture, at the area's tag, verbatim: "color should be better here." Card "Pick the colour of the wildlife area tag on a
  creek's page": A green tag and green bar, as parks on the map (recommended, built), B green tag only, C purple tag.
