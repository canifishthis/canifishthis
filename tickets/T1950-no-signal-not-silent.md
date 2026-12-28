# T1950 — After a night with no signal, the app says "No signal", not "not reporting"

Status: DONE — merged 2026-12-25 (8940e06f4, PR 1352)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1950 | After a night with no signal, the app says "No signal", not "not reporting" | DONE | 8940e06f4 | — |

Release: this release
Affects: both apps

Source: bug hunt r57-eve-2 (medium). Vedder River with signal, then the same page 10 hours later with none: "No gauge on this water reporting · 4 not
reporting", and the last reading, 56 m³/s, was gone. All four gauges report; the phone could not ask. 1.0.0 has it too.

## Owner

- [x] 2026-12-25 — isbug-r57-eve-2, "After a night with no signal, the app says that the gauges do not report" → **"Yes, fix it, with the new words"**
  (the findings page): "No signal since 24 Dec, 21:20. The app cannot tell the flow now." The last reading stays, with its time, with no colour and no
  "normal". His note: **"Keep forecast there too"**.

## What changed
- `ageIndex` (data) marks a gauge `noSignal` when the phone cannot ask AND its reading was current when the saved readings were written. A gauge that was
  already quiet then stays "not reporting".
- The phone cannot ask: the device says it is offline, or its last request, or the update service's last check, got no answer at all (one bar that carries nothing).
- The time in the sentence is when the saved readings were written by our feed, the newest thing the phone knows. The gauge's own time stands under its figure.
- `donorState` has the state `no-signal`; every word about a gauge follows it. The line that counts gauges is left out: nobody knows the count.
- The gauge's box, a lake's own gauge and the gauge page keep the last figure with its time. No rank, no dot, no trend; an alert does not start from it as "now".
- The saved forecast: the coming days, Change and the chart's forecast line stay. With no answer for now, the days can still be picked.
- Small words that go with it (Claude's, not asked): "no signal" on the gauge's dot on the small map and in the list of gauges.

- The list of gauges can fold those with no signal: "2 with no signal", or "2 with no signal, or not reporting" where some were quiet before.

## Not changed
- The feed itself stopped while the phone had signal: "not reporting", as before. "No signal" would be untrue there, and no words are agreed for it.
- An app opened with no signal, on readings saved while our feed had stopped, cannot know that: it says no signal since they were written.
- With a dead line and the page open, the words can follow the last failed request by up to 5 minutes, the page's own beat.
- A visit saved while there was no signal keeps the sentence, as it kept "no reading" before: nothing asks for that hour again.
- The big map: an old reading has no colour and no dot, as before.
- A gauge whose flow is some hours older than its level can say "level only" for that short time, as before.

## Checked
- Whole: core, data and ui tests. A second reading by another agent found two count lines that still said "not reporting"; fixed, with tests.
- In the web app on staging data with the network off and the clock 10 hours ahead: Vedder River. Not on a phone.

## Test on the Mac
After merge, with the other phone looks: line 33 of `tickets/T1600-files/cloud-mac-checks.md`.
