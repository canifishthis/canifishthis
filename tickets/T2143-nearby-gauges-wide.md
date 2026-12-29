# T2143 — Nearby gauges for many more streams

Status: OPEN — a test on the Mac decides if it is built (## Left)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2143 | Nearby gauges for many more streams | OPEN | — | the test against the past on the Mac; if it is good enough: the build, one independent review, the data build of rc 4 |

Release: this release
Affects: data

Changes the flow answer in both apps. Source: the card `q-donors-1` and the bug hunt's `hunt2-gauge-size`.

## Owner
- [x] 2026-12-28 — (the day the answer was read, not given) how wide, with "Wide" as up to 8 nearby gauges: he picked "Wide". His note on the audit of the method: "We want a really good mix of
  accuracy and breadth. We want as many streams as possible with results but still having accuracy".
- [x] 2026-12-29 — it goes into 1.1.0 ("Move new gauge donor system to 1.1.0"), with rc 4 ("Rc4 is good").
- [x] 2026-12-29 — the words on a river without a gauge (card `ui-next-wide`): he picked A, one line under the colour bar: "This river has no gauge.
  The app uses nearby rivers."

## What changes
- A stream without a gauge takes up to 8 nearby gauges. Gauges on the same river come first, and a river of like size counts more.
- By the estimate on the card, streams with a flow answer go from about 3,300 to about 11,000.

## Left
1. On the Mac: the test against HYDAT's past flows (its daily flows are not in the cloud). The first test put about 70 % of streams in the right
   group, 63 % on the weakest ones; saying "normal" every time gets 44 %. The new test must be about as good, or this is not built.
2. The build, with one independent review: it changes what the app tells anglers.

## Acceptance
- The test's numbers stand here, for the streams that gain an answer too, not only for the old ones.
- A river with a gauge of its own answers as before.
