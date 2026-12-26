# T1630 — On a desktop, a water's card is a column with its map beside it, not a phone page scaled up

Status: IN PROGRESS — option A (owner's pick) on claude/project-thread-487ajj; left (Claude): items 2-4 under Left

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1630 | On a desktop, a water's card is a column with its map beside it, not a phone page scaled up | IN PROGRESS | — | the Facts tab's own small map on a desktop; hide the map pane's "Show regulations"; wide shots |

Release: this release
Affects: web app

Source: owner 2026-12-18 (project chat; this release, his "polish too for this release"), verbatim: "One thing we really want to work on is polish too for this release. Like making the
desktop webapp not feel like a mobile app scaled up. Maybe when you click on a stream desktop should have the card open as a column on
map? Idk but maybe take a few proposals. A potentially good ideally for desktop instead of it being a side bar is to make it so when you
click on a stream the card opens but we get the map tab open split screen with the other rules, conditions and facts tab? Idk...
Thoughts?"

## Today

At the desktop class (1280 px and up) a water's card takes the whole window: the nav rail and the map go, Rules is a 560 px reading
column in the middle with empty room at its right, and the map is a fourth tab.

## The options (built in the web app on staging data, shot on Chilliwack River at 1280 x 800)

- A (recommended, built): the card a 520 px column at the left (Rules, Conditions, Facts), the water's own Map pane beside it, always
  shown (its Downstream / Upstream, its parts list, its Layers). The Map tab is not drawn on a desktop.
- B: the same, card and map half and half.
- C: the map at the left, the card a 520 px column at the right (the side the desktop sheets open on, T1607).
- D: today.

Phones and tablets are unchanged: only the desktop class splits, and only a water with a Map (an unnamed reach has none).

## How (`app/packages/ui-native/src/shell/WaterModeHost.tsx`, `shell/deskSplit.ts`)

- `DeskSplit` draws the card pane and the map pane side by side. Each pane is laid out by its own width (`LayoutWidthContext`): the
  card is a phone's arrangement at 520 px; the map pane is the phone's water map (canvas and its bar), not a split of its own.
- What belongs to the WINDOW reads the new `useWindowClass` (`@app/ui` `WindowWidthContext`): a sheet from the card is still the
  desktop's right panel (T1607 B), the day picker is still the popover, and the header is plain, not the phone's tint (T1607 item 6).
- A link to the Map view (`view=map`) shows Rules beside the map; "Other parts of this water have different rules" opens the map pane's
  list. The card's name row does not repeat the Map tab's place line ("From A to B", `WaterPlaceShownContext`): Rules and Conditions
  already say the part ("A → B") under the name.
- The map pane (`WaterMapBare`) keeps the Map view's report link and its no-select; its + / − follow the window's class.
- Swipes between views are off in the split (a desktop has a mouse).
- Only in a browser (`Platform.OS` web, a `document`): a phone or tablet app at 1280 dp keeps its own arrangement, and the server-drawn
  water pages (tools/seo) keep the wide page (their 16 KB budget, T196). On a desktop the app's split replaces that page at the hand-over.

- One tree at every width (2026-12-25, bug hunt r97-desk-2): narrower than 1280 px the same card pane fills the window and only the map
  pane is absent. Before, a page zoomed to 125 % or a big tablet turned in its browser made the card again: Level went back to Flow, the
  chosen gauge changed, and an open fish or day picker closed. The card's swipe is switched off in the split, never absent, for the same
  reason. Still so: the list of parts closes with the map pane; where a page goes from one column to two (900 px of its own width), the
  Conditions list "gauges used for this estimate" folds and Facts with a map beside it starts at its top.

## Left

1. Owner picked A (## Owner).
2. The Facts tab still draws its own small map above the facts: on a desktop that is a second map beside the pane. Proposal: drop it
   in the split (the pane is the map). Not done here.
3. The map pane's "Show regulations for this part" does nothing new while Rules is already beside it. Proposal: hide it in the split.
4. Seen in the second review (W69), not changed: the Facts window's 4 s give-up counts from the claim.
5. Proof not run here: web 1440 and 1920 shots, dark and cvd, text scale 1.3 (ui-change skill 5).

## Acceptance

- `T1630.desk-split.test.tsx`: the shape (desktop only, a water with a Map), the widths, a pane's class vs the window's, and the card
  pane's header plain in a desktop window (fails with the header reading the pane's class).
- `T1630.one-tree.shell.test.tsx`: Level stays chosen from 1440 px to 1152 px and back; a folded Facts list stays folded; the Rules page
  is not made again.
- Shots of the pick at 1280 and 1440 on staging data.

## Owner

- [x] 2026-12-18 — which desktop layout should a water's card use? A: card column left, map beside (Rec.); B: half and half; C: map
  left, card at right; D: keep today → "A: card column left, map beside" (2026-12-18)
