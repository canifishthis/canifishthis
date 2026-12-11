# T1425 proposal: same-name waters say where they are (web first, 2026-12-08)

Pictures (web app, real tokens and fonts; the words are examples, nothing is built): `overview.png` (Today, A, B, C, D side by side),
`option-A.png` ... `option-D.png` (one sheet each: card header + badge, the tap list, tab title + heading + mocked Google result,
large text). `real-regs-page.png` is the real web app header the words go into. Examples on every sheet: Moose Lake in Cariboo
(only one there), Moose Lake in Kootenay (two there), Moose Lake in Peace (two lakes 1.8 km apart, a tie), Long Lake in Cariboo
(five there), Cultus Lake (a name nobody else has: nothing added). All are real waters from counts.py on release r-cb33c6f1a341.

Shared by A-D: the badge ("SAME NAME" + "12 waters in B.C. are called Moose Lake. Check that this is the one you want. Tap to see them all."),
shown only when the name is shared; a tap opens a list in place (v chevron) of the same-name waters, each with its qualifier, the
open one marked "YOU ARE HERE". The page `<title>`, heading and meta description carry the same qualifier (60-character title rule kept).
Search rows reuse the same words (one composer, T1191).

Today (code at origin/main): the app card says only "Moose Lake". The static pages already put "near <town>" (else the region) in the
title and "no. k" on ties (`app/tools/seo/site.ts`); the app search row shows "Lake · Region 5 · MU 5-2 · near 100 Mile House · 20 km".

## A (recommended): region name; add "20 km W of <town>" only when the region alone does not tell them apart
- Cards: "Cariboo" | "Kootenay · 20 km E of Canal Flats" | "Peace · 177 km W of Fort Nelson · no. 1 of 2" | "Cariboo · 22 km W of 100 Mile House".
- Told apart: 6,020 of 6,932 shared waters (87 %); names fully told apart 2,056 of 2,257 (91 %). Region alone is enough for 4,183 (60 %).
  With the whole ladder (tenths of km, then next town) 6,930 of 6,932.
- Cost: data build for nearest town + line per water (binding diff shown first); one composer. Risk: two shapes of words, and far lines are coarse.

## B: region name and nearest town, always ("Cariboo · near 100 Mile House")
- Told apart: 5,615 (81 %); names 1,929 (85 %). 1,317 waters keep the same words (the Fort Nelson pair, Twin Lakes).
- Cost: data build for town only (the web pages already have it). Risk: "near" gives no distance; one shape of words.

## C: always "20 km W of 100 Mile House", no region name
- Told apart: 6,020 (87 %); names 2,056 (91 %). Same as A, but the region is not on the card.
- Cost: as A. Risk: the owner asked for the region; the rules differ by region and the synopsis is read by region number.

## D: region name only, plus the badge (cheapest)
- Cards: "Cariboo" | "Kootenay · no. 2 of 2" | "Peace · no. 2 of 4" | "Cariboo · no. 5 of 5".
- Told apart: 4,183 (60 %); names 1,421 (63 %); 2,749 waters keep the same words.
- Cost: no data build. Risk: the "no. 2 of 4" numbers tell nothing, so the list cannot help the angler choose.

## Not in the pictures
- A water in two regions would say "Cariboo and Thompson-Nicola" (as T1191's labels). The region number ("Region 5") is in the meta
  description only; it could also go on the card.
- The badge needs no new icon (the app has no warning icon; the word SAME NAME is a Badge "strong"). The long sentence sits in a
  tappable row, not in the Badge (a Badge is one line, never wraps).
- Phone (Mapbox) pictures come after the pick (owner: web first).

## The dialog question (one question)
Question: "A card for Moose Lake should say where it is, and say that 11 other waters have the same name. Which words do you pick?"
- A (recommended): Region name; add the distance from the nearest town only when needed ("Cariboo" or "Kootenay · 20 km E of Canal Flats"). 87 % told apart.
- B: Region name and nearest town on every one ("Cariboo · near 100 Mile House"). 81 % told apart.
- C: Distance from the nearest town on every one, no region ("20 km W of 100 Mile House"). 87 % told apart.
- D: Region name only ("Cariboo"), and "no. 2 of 4" where it repeats. 60 % told apart, cheapest.
