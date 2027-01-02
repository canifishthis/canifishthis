# T2212 — The Facts page: six groups of faults from the screens audit

Status: DONE (9b32e9b61) — merged in PR 1641

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2212 | The Facts page: six groups of faults from the screens audit | DONE | 9b32e9b61 | |

Release: this release
Affects: both apps

Source: the screens audit of 2027-01-02, the cards `hunt3-screens-…` on the findings page.

## Owner
- [x] 2027-01-02 — `runs`: pale days and the words "Some years", no stop bar when fish reach the whole river, one line for a lake with no run, the same months on card and page → "yes"
- [x] 2027-01-02 — `stocking`: no "Usually next" where none is likely, "Years stocked, by month", "All sizes" first, the year under the clarity, "stocked 2026", a cutthroat's own picture → "yes"
- [x] 2027-01-02 — `insects`: months at the end of each row, full colours, the best first and how many are out → "yes"
- [x] 2027-01-02 — `road-trail`: the box is named "Recreation site" again → "yes"
- [x] 2027-01-02 — `small-facts`: places past the river's own length, "in B.C.", a flow under zero, "KENNEY DAM", "last seen" over no year → "yes"
- [x] 2027-01-02 — `large-text`: the year under the fish's name, the days and year buttons on two lines, fewer months, "Now" whole, two big numbers in one dot → "yes"

## What changed
- **Runs.** A day that counts only in some years is pale, with "Some years" in the key, and as the tag when today is such a day. Fish that swim the whole river have no stop bar. A water with no
  run of any salmon says "No salmon or steelhead run is recorded on this water. No record does not mean no fish." whichever fish is picked; where only another stretch has a run (the lower Stikine) the old line stays. Card and page take a month from its fourth day on, by one rule (`monthsOn`); an insect's months are
  all those its page's list has it in.
- **Stocking.** "Usually next" shows only when a lake got fish in one of the last two years and in consecutive years, or gets them every second year and this is the year. On staging's data 594 lakes have it, 37 fewer.
- **Insects.** The card's rows begin with those at their best today; the card says "8 likely now"; on the page each row ends with its months and no bar is faded.
- **Along the river.** A place more than 0.5 km past both the river's length and the end of its drawn line is left out. The Kettle's lakes are past its listed length but on its line: they stay. No named rapids of the release stand past a river's end, so those are not asked.
- **Names in capitals** of the dam list are written as names; short ones like IPP stay.
- **A flow under zero** by less than 0.1 m³/s (a dry or frozen gauge's small error) is 0, in the app, the website and the shared picture (`figureIn`). A bigger one stays: the tide can turn a river (T1968).

## Left
- The seventh card (`small-phone-facts`, a lower map on a low screen) is T2217.
- Not part of the yes, and not changed: a lake that goes on outside B.C. does not say "in B.C." on its card; on the Stocked fish card there is an empty space under "Usually next" (`Answer`'s
  `flexBasis` in a column), as before.

## Acceptance
- [x] Every water of staging's release r-320ad7c78d1a read through the same functions: card and page name the same months on all of them, and 1,510 rivers swum whole have no bar.
- [x] Web export on staging's data: Vedder, Cowichan, Nechako, Roberts, Reginald, Hotel, Kager, Browning and Okanagan; 195, 320, 360 and 390 wide; light and dark.
- [x] One independent review: nothing that must stop it; its points on months, the screen reader's words, and the switch's width are in. Left: one old pair of years in a row still makes a lake of every second
  year a yearly one for "Usually next" (4 lakes); a visit's own list
  can still show a flow under zero (`spots/words.ts`), and the runs page's bars have no pale days (it says them in words).
- [x] The Mac's look on both phones (T1600's cloud page, line 90): every press passed, Mill Lake's size buttons too. The choice between the two "no run" lines came later and was looked at in the web export only.
