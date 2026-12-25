# T1921 — Park names as B.C. Parks writes them

Status: IN PROGRESS — built, in its pull request; shows after the next data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1921 | Park names as B.C. Parks writes them | IN PROGRESS | — | merge before the data build; on a phone, look at Chilko Lake: does the letter ʔ show in "Ts’ilʔos Park"? |

Release: this release
Affects: data

Source: bug isbug-r45-website-5 and card q-words-90 of the All findings page.

## Owner
- [x] 2026-12-24 — isbug-r45-website-5, "A park name with a question mark in it: “In Ts'il?Os Park”", with the suggestion "A short list of right names,
  and a check in the data build that no name has a “?” in it.": "yes"
- [x] 2026-12-24 — q-words-90, how to write the park names: a, "As B.C. Parks writes it"

## The names (each read on the park's own page of bcparks.ca, 2026-12-24)
| the province's layer | shown before | shown now |
|---|---|---|
| TS'IL?OS PARK | Ts'il?Os Park | Ts’ilʔos Park |
| TA CH'ILA PARK [A.K.A. BOYA LAKE PARK] | Ta Ch'ila Park [A.K.A. Boya Lake Park] | Tā Ch’ilā Park (Boya Lake Park) |
| HATHAYIM MARINE PARK [A.K.A. VON DONOP MARINE PARK | Hathayim Marine Park [A.K.A. Von Donop Marine Park | Háthayim Marine Park (Von Donop Marine Park) |
| KHUTZEYMATEEN PARK [A.K.A. KHUTZEYMATEEN/K'TZIM-A- | Khutzeymateen Park [A.K.A. Khutzeymateen/K'tzim-A- | Khutzeymateen Park (Khutzeymateen/K’tzim-a-deen Grizzly Sanctuary) |
| SAY NUTH KHAW YUM PARK [A.K.A. INDIAN ARM PARK] | Say Nuth Khaw Yum Park [A.K.A. Indian Arm Park] | Say Nuth Khaw Yum Park (Indian Arm Park) |
| DUNE ZA KEYIH PARK [A.K.A. FROG-GATAGA PARK] | Dune Za Keyih Park [A.K.A. Frog-Gataga Park] | Dune Za Keyih Park (Frog-Gataga Park) |

## What it does now
- `place_names.area_display`, the one maker of a shown area name, writes a second name in round brackets and takes the four broken names from
  `PARK_NAMES`. The map's label, the card and the "In … Park" line all read it. Ids and tokens keep the layer's own spelling.
- The data build stops on a shown area name with a "?" or a square bracket: in the map's areas and access rows (`area_name_uncleaned`) and in
  `display.areas` (`area_name`). A new park with a lost letter then needs its real name in `PARK_NAMES`.
- All 930 names of the province's park layer pass (read from its map service on 2026-12-24).
- The map's shipped letters hold ʔ and ā. The app's own text uses the phone's letters: a look on a phone is on the phone pass.
- A rule's place label reads the same names (no rule names one of these parks today).
- Not here: seven long names that the province's layer cuts at 50 letters without a second name ("… Marine Park - Woods Landing South Sit").
- The invented small province gave its closed land the id "way/970000001"; real ids are digits only, so it now does too.
