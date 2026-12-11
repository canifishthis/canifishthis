# Q5 (T1483, round 2): a leaner Map tab for a water

Picture: /private/tmp/claude-502/s/357184303916/scratchpad/proposals/p2/T1483-lean-q.png (Today, A, B, C at 320 x 568, 390 x 844 and 1280 x 800; web, light).
All pictures already have your picks: credits under the key, always shown; the Key button with its word; no whole-water button.

Your words: "remove it. also the short screen really shows how much relastate is taken up with needless white space here.... we need to make this leaner and more efficent".

Today, under the map there are, one under the other: the "This river is one part" row, the "WHOLE WATER" heading with the name again, a gap, the two step buttons, the purple button, the "Flows into" link, a gap, the "Report a problem" link. On the 320 x 568 screen the map is a strip about 72 px tall.

Map height with each option (the map you can see):
- 320 x 568: Today 72 px; A 170 px; B 175 px; C 222 px.
- 390 x 844: Today about 350 px; A about 445; B about 450; C about 500.

Options:

- **C: Fold the rest into "More" (Recommended)** - Under the map only: the part's name, the two step buttons, "Show regulations for this part", and a "More about this water" row. The parts list, the "whole water" line, the "Flows into" link and "Report a problem" open under that row. The most map. This is the same card the app already uses at the largest text size (T1418), now always. The cost: "Flows into ..." needs one more tap (it is also the tag on the map at the mouth).
- **A: Trim the empty space** - Everything stays, with nothing that is empty: the "This river is one part" row goes (a list of parts shows only on a water with many parts), the "WHOLE WATER" heading goes, the name takes one line, gaps are smaller, and the "Flows into" place is only kept where there is a link.
- **B: Trim and the links on one row** - A, plus "Flows into ..." and "Report a problem" side by side on one row (they wrap to two rows on a narrow screen).

Why C: it gives the most map on every size, and the short screen gets a real map (222 px against 72 px). If you want every link visible at once, B.

Notes:
- 1280 wide: the page is two columns (text left, map right); the same trims apply there (A, B, C look alike on desktop; C's fold is phone-only). Today's desktop column has the same empty heading and gaps.
- The page title "Vedder River" above the map and the name under it repeat each other. Not changed here; say if you want one of them to go.
- Built behind `?p2lean=a|b|c` in `app/packages/ui-native/src/water/WaterMapView.tsx`.
