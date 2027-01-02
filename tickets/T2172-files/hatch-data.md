# T2172 — where the hatch dates come from

Read and worked out on 2026-12-31 and 2027-01-01. The sightings, scripts and the list of everything searched are in the project's files,
`/mnt/project-files/after-1-1-0/hatches/` (`README.md`, `round3/`), not in git.

## The dates
- 12,244 dated sightings of adult insects, one per kind, place and day, from GBIF and iNaturalist: B.C., Alberta, Washington, Idaho, Montana. About
  1,300 B.C. photos with no life stage were looked at one by one, and 258 left out (young, or unclear). 5,403 of them have a river's air temperature.
- A list's four dates are the days by which 10, 25, 75 and 90 % of the sightings were made: thin from the first, thick between the middle two.

| insect | told by | dates from | sightings with air |
|---|---|---|---|
| Salmonflies | Pteronarcys | sightings, by spring air | 336 |
| Golden stoneflies | Hesperoperla, Calineuria | sightings, one list | 94 |
| Yellow sallies | Isoperla | sightings, by spring air | 123 |
| Summer grannom | Brachycentrus americanus | sightings, one list, from all 52; few are from B.C. | 22 |
| October caddis | Dicosmoecus gilvipes | sightings, by spring air: warm 100; cool 7 and eight reports from the Elk (August 27 to October 9); none for a cold spring | 108 |
| Net-spinning caddis | Hydropsyche | sightings, one list | 298 |
| Pale morning duns | Ephemerella | sightings, one list | 62 |
| Speckled mayflies (lakes) | Callibaetis | sightings, one list | 834 |
| Green drakes | Drunella | 20 sightings, B.C. guides, 18 reports from the Elk | 20 |
| Blue-winged olives, pale evening duns, spring grannom | | B.C. fishing guides | too few |
| The other lake insects | | B.C. lake guides, Interior lakes | not used |

## A river's spring
- March to June air, from 2,095 weather stations (NOAA, GHCN monthly, 1996 to 2025), fitted by place and height: 0.48 °C off on Canadian stations left
  out. The app reads it off a table (1 by 2 degrees, four heights): 0.04 °C off the fit itself.
- The height is the river's middle: its mouth plus 20 % of its rise (rivers over 65 km) or 35 % (the rest). Against the ground's height at the middle point of
  1,200 streams the air is then 0.6 °C off.
- Does it help? Mean miss in days on areas left out: one list for all, three lists by temperature, dates between the lists:

| insect | one list | three lists | between the lists |
|---|---|---|---|
| Salmonflies | 29.3 | 26.6 | 24.2 |
| Yellow sallies | 32.2 | 28.3 | 27.6 |
| October caddis (gilvipes) | 21.6 | not tried | 19.5, a straight line |
| Summer grannom | 14.7 | not tried | 16.0, a straight line |

- So a date here is a usual time, weeks wide, not a forecast. The cold dates of salmonflies rest on 11 sightings. Summer grannom, golden stoneflies,
  net-spinning caddis, pale morning duns and speckled mayflies got no better
  with temperature, and have one list.
- The cool dates of October caddis were set by hand: the 7 sightings alone give August 21 and 29, September 17 and 19, but the Elk's reports have loads of them on
  September 26 and still name them on October 9, so the best time ends on the first of these and the last date is the second.
- Corrected after review: October caddis were first cut from all Dicosmoecus. In cold places those are D. atripes, which flies in July and August; the
  anglers' October caddis is D. gilvipes. Summer grannom first kept an older cut by another air table, which could not be worked out again.
- August water temperature was tried too: it helped less, and not at all for salmonflies.

## Stream surveys
- CABIN, Environment and Climate Change Canada (Open Government Licence – Canada): 4,047 visits in B.C. with insects. They hold young insects, so they say
  what lives in a river, never when it hatches.
- A visit is a river's when its site name holds the river's name, it stands in the river's box, and a piece of the river (FWA code) lies within 1.5 km:
  2,262 visits. 207 rivers have 3 or more and are listed. Sites named for a tributary, or for no named water, are left out.
- "No young found" is said only where every survey of the river named the genus of such insects: 623 zeros of 814 had a record with only the family or
  the order, and have no line (-1). A count ("51 of 60") is the surveys that named it, so it can be low.
- Surveys do not tell spring grannom from summer grannom: both have one count, and the line says "grannoms".
- An insect counts when its genus was named. Arctopsyche, Cheumatopsyche and Parapsyche count as net-spinning caddis; Claassenia and Doroneuria as golden
  stoneflies. Pale evening duns have no line: the name could not be tied to one genus.

## Left out on purpose
- UBC's insect traps (doi 10.5683/SP3/5EPVCS): the owners' permission is needed for any use. WorldClim: no commercial use, no redistribution.
