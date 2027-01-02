# T2210 — The clarity question: five faults and a heading that asks

Status: IN PROGRESS — a look on a phone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2210 | The clarity question: five faults and a heading that asks | IN PROGRESS | | A look on a phone (T1600's cloud page, line 88) |

Release: this release
Affects: both apps

Source: the screens audit of 1.1.0, cards hunt3-screens-clarity-question and hunt3-screens-clarity-heading. The question is T2171's.

## Owner
- [x] 2027-01-02 — The five faults, on the findings page: "Yes, fix all".
- [x] 2027-01-02 — The heading, on the findings page: "Tell us", "At the river? Tell us how clear it is" (against the old "How clear is the water?").

## What changed
- One set of five drops (`ui-native/src/clarity/ClarityDrops.tsx`), empty for clear and full for dirty, in the question, on a visit's page and when a visit is added. A visit's card shows
  its one drop and its word; a visit that says no clarity has no drop. What is stored (1 to 5) is as it was.
- "Sending…" stands for three seconds at most; then the thanks, and the outbox goes on. The thanks follows its answer: "Sent when you are online" becomes "Thank you." once it has gone,
  or "Could not be sent." if the worker refuses it for good (`ui/src/claritySend.ts`).
- The depth's page has a wide "Done". A number out of its limits keeps the page open, also after the menu's ×.
- "Tell us" comes back when the visit's clarity or its day is another than in its last answer. A visit opened again while its answer waits says so.

## Limits
- A second answer for a visit does not take the first away: an answer holds nothing that ties it to a visit.
- What was sent of a visit is known only until the app restarts (T2171).

## Test
`ui-native/src/clarity/ClarityAsk.test.tsx`, `data/src/report/outbox.test.ts`, `ui-native/src/spot/SpotPages.render.test.tsx`.
