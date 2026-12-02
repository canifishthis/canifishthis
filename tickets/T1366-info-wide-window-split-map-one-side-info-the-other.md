# T1366 — Info on a wide window: a split with the map on one side and the facts on the other

Status: IN PROGRESS — built in PR fix/T1361-android-add-crash-and-info-batch (commit 49961a81c); the 900 / 1280 / 1920 px light and dark look is NOT yet compared side by side (needs the web build with tiles); the owner's look after; left (Claude): see the row

Release: NEXT update, not the 0.11.0 patch (owner 2026-12-02, asked in the 0.11.0 patch chat; the patch carries only T1361's fix).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1366 | Info, desktop/tablet width: split column, map one side, facts the other | IN PROGRESS — PR open | 49961a81c | the web look at 900, 1280, 1920 px, light and dark, before and after; the owner's look; a water with no pinned map (streams) stays one column |

Source: owner 2026-12-02: "make the map in desktop mode for info a split column with map on one side and info on other like here" and the link above
(Wahleach Lake, view=info on the staging site).

## Work
0. THE LOOK IS THE MAP TAB'S (owner 2026-12-02: "for split screen info look at map card it has the same look i want"): the same two-column split as the Map tab
   on a wide window, text left and the bordered map right, the same widths, gutter and frame. Take it from the Map tab, not from the example page.
1. Open the Map tab and the example on the staging site at desktop width and at the tablet breakpoint (900): note the sides, the text column's width and what scrolls.
2. The Map tab already splits from the app's tablet breakpoint (T752: `useWaterMapSplit`, `WaterSplit`, `SPLIT_TEXT_WIDTH` 420 text, map on the rest,
   `WaterFrame.tsx`; pinned by `WaterMapSplit.shell.test.tsx`). Give the Info view the same split by the same pieces, not a second layout: below the breakpoint the
   phone layout stays as it is (T1362 changes the phone's map size).
3. The facts column scrolls by itself, the map stays; the tab order is tabs, facts, map; the existing Info tests keep passing and a new shell test pins the
   split at 900 and 899 like `WaterMapSplit.shell.test.tsx`. Look on the web build at 900, 1280 and 1920 px, light and dark, largest text.
4. Decide with the owner only what the example does not settle (which side holds the map, a draggable divider): ONE question as whole options with
   pictures, after the build.
## Acceptance
At 900 px and wider the Info view is two columns, facts and map, each with its own scroll; under 900 it is unchanged; no new layout code duplicates
`WaterSplit`.
