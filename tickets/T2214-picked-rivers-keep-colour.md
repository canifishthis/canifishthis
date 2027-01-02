# T2214 — The rivers picked on the Conditions map keep their colour on every day

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2214 | The rivers picked on the Conditions map keep their colour on every day | IN PROGRESS | | The pull request, its review and the merge |

Release: this release
Affects: both apps

Source: the screens audit of 2027-01-02, card `hunt3-screens-only-rising`.

## Owner
- [x] 2027-01-02 — "Yes rivers keep color after flood", on: "after you press \"rivers rise a lot\", rivers lose their colour on the days after their peak, which looks like \"No forecast\". Should they keep their colour on every day?"
- [x] 2027-01-02 — on the card "Choose how the forecast list shows its days with large text": "A: text stops growing" (the last part of `hunt3-screens-own-forecast`, T2213)

## What changed
- A press on "4 rivers rise a lot, most Wed" remembers the gauges it picked. Their rivers stay in colour on every day until the cross is pressed, or until none of them is in view. Before, each
  day asked anew which rivers still had their change ahead: on Vancouver Island 52 rivers in colour at the press, 2 on Thursday.
- While picked, the line counts the rivers in colour on every day and keeps its cross, since it is the only way back. The arrows under the days are of what is still ahead.
- A river with an arrow is always in colour, also one that was not among those picked (picked on Friday, then back to Now).
- **The forecast list with large text:** the names and the days' letters stop growing at 1.3 times, the size that labels stop at everywhere, so the seven days keep their room. On a phone
  too narrow for that (360 wide: "Mo" and "We" came out as "…" on the Mac's Android) they stop a little sooner, where the seven days still fit; at 320 wide at 1.04 times.
- **The iPhone's map** (Mac, c8c63f3408): in 2 of 9 tries the Fraser, the Harrison and the lakes came back in colour from Wednesday on, with the card right. It looks like T2151's fault: another
  day's labels (`standing`, `kn`) land after the look was written to the layers, and leave the lines they are on in an older look. Its cure, the colours written once more after the labels, was for
  Temp only; now it is also for a Conditions map that greys all but a few rivers, colours and opacities (`paintAgain`, `native/mapbox/useStyleJson.ts`).

## Seen on phones (Mac, e4b3f6925, 2027-01-02)
- iPhone: 20 of 20 rounds right; before the cure 2 of 9 were wrong, and 1 of 4 on plain main, so the fault was older. Android: one round right, and "Mo" and "We" whole at 360 x 640 with the largest text.

## New find, not fixed (needs the owner's yes)
- Android, 360 x 640, largest text: the forecast list over the Conditions card scrolls only when the swipe starts in its upper half. One that starts in about the bottom 60 of its 138 points does nothing, though a tap there
  works. Not checked whether main before this ticket did the same.
