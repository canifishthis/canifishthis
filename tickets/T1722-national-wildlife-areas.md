# T1722 — National Wildlife Areas: add the five areas and their fishing rules

Status: OPEN — agreed by the owner on 2026-12-22; words, outlines and draft rules are ready, no code yet.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1722 | National Wildlife Areas: add the five areas and their fishing rules | OPEN | — | the map layer and its look (pictures first), the rules, an atlas build, a binding diff, a second review |

Release: future
Affects: data

The release after next: it needs new outlines in the map, so a full atlas and tile build.

## They are not national parks
The owner asked. The app has seven national parks and reserves in B.C. (Glacier, Gwaii Haanas, Kootenay, Mount Revelstoke, Pacific Rim,
Southern Gulf Islands, Yoho) and only provincial wildlife management areas. No National Wildlife Area is in it: checked in
`area_closures.json` and in release `r-82fc4a03690c`. The Canadian Wildlife Service runs them, not Parks Canada.

## Sources
- Rules: Wildlife Area Regulations, C.R.C., c. 1609, as rewritten by SOR/2020-256:
  https://gazette.gc.ca/rp-pr/p2/2020/2020-12-09/html/sor-dors256-eng.html. Section 3(1)(b): no person shall "hunt, fish or trap" in a
  wildlife area, unless Schedule I.1 Part VIII lists it. SOR/2026-200 rewords section 3(1) from April 1, 2027; the meaning is the same.
- Outlines: Environment and Climate Change Canada, CPCAD, Open Government Licence - Canada. Copied to
  [T1722-files/national-wildlife-areas.geojson](T1722-files/national-wildlife-areas.geojson), 11 units.

## The rules
| area and unit | rule | waters inside |
|---|---|---|
| Columbia: Wilmer, Brisco, Spillimacheen, Harrogate | No fishing (none is listed for it) | Wilmer Creek 2.5 km, Bugaboo Creek's last 0.35 km, Brisco Creek 0.08 km |
| Qualicum: Nanoose Bay, Marshall-Stevenson | No fishing (only Rosewall Creek is listed) | Nanoose Creek's last 0.47 km, Bonell Creek 0.10 km |
| Qualicum: Rosewall Creek | "Sport fishing in designated areas of the Rosewall Creek Unit" | Rosewall Creek 0.55 km |
| Vaseux-Bighorn | "Sport fishing from a non-motorized boat" | Okanagan River oxbows, edge of Vaseux Lake 0.4 ha, Irrigation Creek 1.2 km, Vaseux Creek 0.1 km |
| Widgeon Valley | "Sport fishing from a non-motorized boat" | Widgeon Creek 1.2 km |
| Alaksen | "Sport fishing from a boat in the portion of the Fraser River located in the wildlife area" | tidal water only: no rule of ours |

All of them: sunrise to sunset only (section 3.1(3); Alaksen has its own hours), and no lead sinkers or jigs under 50 g. Where fishing
is listed it still needs "any applicable federal permit" and B.C.'s own licence and rules.

## The change
1. An area kind of its own in `area_closures.json`, drawn from the file above (`file`, as the sign zones are), with a clean cut (E30), so
   a creek is closed only inside. It is not put in the national parks layer.
2. The closed units: area closures in the shape of T1720, with a new `place` ("wildlife_area") and its own words.
3. The three units with fishing: boat, time and lead rules. The local-closure shape holds only a full closure, so these need their own
   shape, with the same `authority` citation.
4. The map look and every new word go to the owner as pictures first.

## Not known yet
- Where the "designated areas" of Rosewall Creek are. The regulations do not say; canada.ca refuses our reader. Until a page or the
  Canadian Wildlife Service says, the app can only repeat the rule's words. T1722 must not guess it open or closed.
- Whether a shore angler at the edge of Vaseux Lake stands inside the area. The 0.4 ha may be a drawing error.

## Owner
- [x] 2026-12-22 — "Should the app add these areas and their fishing rules?" Answer (findings page): yes. Note, verbatim: "Are these
  national parks? We have those already? If not we can add"
