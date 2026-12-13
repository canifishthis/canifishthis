# T1491 — Facts tab: the map key shows only coloured lines, no words, on both phones

Status: IN PROGRESS — left (Claude): iPhone picture of the Facts key words, on rc.3; Android pictures are in the ticket; merged #726 #852

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1491 | Facts tab: the map key shows only coloured lines, no words, on both phones | IN PROGRESS | 550e214a2 | Claude: iPhone picture of the Facts key words, on rc.3; Android pictures are in the ticket |

Source: T1481 UI sweep, 2026-12-09, 0.12.0 batch 4 (`T1491-files/facts-key-no-words-ios-dark-android.jpg`; left iOS
dark, right Android light, both at normal text size). Facts tab, Runs, map key open: a narrow card with four (iOS)
or one (Android, rest blank) coloured line swatches and no words beside them, so the reader cannot tell what the
colours mean. The web's Facts key shows its words.

## Owner
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1", "so maybe just ticket for 0.12.1" (2026-12-09, for all the sweep's finds)

## Work
Find why the phone's Facts key card draws at swatch width (the key's rows for the Facts map, or a width the card
takes from its first row); show each swatch with its words as the Rules and Conditions keys do; pictures on both
phones, light + dark, normal + largest text. Size: S.

## Result (0.12.1 lane B)
Checked on the Pixel emulator (n1_pixel_b) at text 1 and 2.0, light and dark: the Facts tab's Runs key shows every swatch with its words
(`T1491-files/after-android-key-t1-light.jpg`, `after-android-key-t2.0-dark.jpg`; the other two combinations were shot too and read the same). The words went in with T1533 (`Legend.tsx`: the words
take their own width, so the card is as wide as its rows) and T1536 (the key on the map). No further code change. The iPhone was not shot.
