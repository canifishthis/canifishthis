# T1822 — The map key does not explain the red hatching or the brown and green land

Status: IN PROGRESS — built as proposed, waits for the owner's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1822 | The map key does not explain the land colours | IN PROGRESS | — | the owner's pick, then the pull request |

Release: this release
Affects: both apps

Source: bug hunt r11-land-4, 2026-12-22.

## What was wrong
Near Cultus Lake the map has red hatching, brown blocks and dark green areas, and the key named none of them. The Layers list once did; that
line was taken out, so the meaning was nowhere.

## What changes
The open key of the Rules, Conditions and Facts maps has a small group "Land" with four lines: "Park", "Indigenous land", "No entry or no
fishing" (land with no public access, ecological reserves, national parks and historic sites: one red, as the map draws them) and
"Permission needed". The swatches read the map's own colours, tints and hatches (`landKeyColours`). Not named: the darker green of the one
regulated watershed (the Liard), whose own rules are on its waters.

## Owner
- [x] 2026-12-22 — Is it a bug that the key does not explain the land? (findings page, isbug-r11-land-4). "yes", to "Add a short “Land”
  group to the key. You will see the words and pictures first."
- [ ] 2026-12-23 — How should the key explain the land colours: A a group "Land" with four lines (recommended, built), B the four words side
  by side with no heading, C as today? Pictures are on the findings page.
