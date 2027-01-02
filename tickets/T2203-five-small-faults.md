# T2203 — Five small faults for 1.1.0: back, search, the map beside Conditions, the saved reading

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2203 | Five small faults for 1.1.0: back, search, the map beside Conditions, the saved reading | IN PROGRESS | | The Mac's look on both phones, the second review, the merge of its pull request |

Release: this release
Affects: both apps

Source: the owner, 2027-01-02, on a list of five small bugs: "fix these yes in 1.1.0".

## What changed
1. "Reading saved on this device" stayed up to 5 minutes after the phone was back online: only the 5-minute round read the gauges again. Now a saved copy that stood in is read again 0.5, 3, 10, 30 and 120 seconds after the connection is back
   (`ui/src/backOnline.ts`), and the screens hear of the new copy (`data/src/feed/http.ts`).
2. Going back from a gauge or a nearby water landed at the top. Conditions kept no place at all (`ui-native/src/rememberedScroll.ts` now does). Rules did, but waited at the top until the page was tall enough, and a page left at its
   foot could wait the whole 3 seconds and give up; it now goes as far as it can at once and follows the page as it grows (`regs/scrollMemory.ts` `goToPlace`). Each water's Rules page is a view of its own.
3. Another river pressed on the map beside Conditions opened its Rules. It opens its Conditions, and so do the steps and exits into another water (`shell/WaterModeHost.tsx`, `ui/src/waterMap.ts`).
4. Search results could be scrolled until the list looked empty: the room under the last row was measured while the sheet was still sliding up. It is measured from the dim behind the sheet, which does not move (`SearchSheet.tsx`).
5. The "Try again" button's timer ran on after its box was gone and failed tests at random (`regs/OldListsBox.tsx`).

## Limits
- The iPhone fault of 2 on Rules was not repeated in the cloud: the cause above is read from the code. The look on the iPhone decides.

## Test
`ui/src/backOnline.render.test.tsx`, `ui/src/waterMap.test.ts`, `ui-native/src/WaterScreen.back.test.tsx`, `ui-native/src/T2196.desk-flow.shell.test.tsx`, `ui-native/src/SearchSheet.keyboard.native.test.tsx`, `ui-native/src/regs/OldListsBox.test.tsx`.
Mac: line 85 of [the cloud page](T1600-files/cloud-mac-checks.md).
