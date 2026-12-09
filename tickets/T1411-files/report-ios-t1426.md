# iPhone T1426 items 1, 2, 4 — lane ended early (API network error), 2026-12-08 ~17:30 MST

Written by the first chat; the lane never sent a full report. UNREVIEWED: read its commits before merging.

Branch b012/4-scroll (worktree ~/dev/personal/wt-b012-4-scroll), based before 6decf7a74 (rebase or merge it into
b012/4-tiles), clean tree, 2 commits, not pushed:
- c37703d40 fix(T1426): the iOS keyboard bar's box no longer takes the taps on step 3's day chips.
  CAUSE FOUND for items 1+2: React Native lays an InputAccessoryView out absolute at the top-left of its parent,
  screen-wide and bar-high; on the iPhone that empty box took the taps meant for Today / Yesterday / 2 days ago.
  The bar now sits in a zero-size holder that takes no touch. Also: a testID on the visit page's notes field; t1426.mjs
  gains the tester's paths for item 4 and a blank-end measure.
- 0b696af8b test(T1426): t1426 finds the visit page again; a chip under the header is not tapped.

Item 4 (visit page scrolls into blank space): NOT concluded. The lane's last words: "The search screen hides the tab
bar, so the scenario got stuck there, and the cleanup left the test spot behind. Fixing the scenario so it leaves
search first." Lead (unproven): RN ScrollView keyboard-frame inset (RCTScrollViewComponentView.mm
_keyboardWillChangeFrame) kept on a scroll view after the keyboard hides; PageFrame.tsx automaticallyAdjustKeyboardInsets.

Left:
1. On n1_iphone_mapbox (reinstall only, lock heavy-job-2): delete the leftover test spot (title starts "Testbed T1426").
2. Check c37703d40 has a jsdom/unit test that fails without it (the commit message names none); mutation-check.
3. Finish item 4, or ship batch 4 without it and leave it open in T1426 with the lead above.
4. Runs: app/tools/testbed/out/runs/ios-2026-12-09T00-29-01 (latest), ios-2026-12-09T00-02-39, ios-2026-12-08T23-33-22.
