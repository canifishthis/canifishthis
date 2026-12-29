# T2113 — A lost forecast comes back, and the coming days tell no fall that nobody knows

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2113 | A lost forecast comes back, and the coming days tell no fall that nobody knows | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging |

Release: this release
Affects: both apps

Source: bug hunt n5-1, n5-2, h9-2 and h1-2, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on the findings page: "A gauge that fails to answer once can lose its flood forecast until midnight",
  "The water is still falling on the last day shown", "Just before a flood, tomorrow can show lower water than today".

## What was wrong
- A gauge that did not answer in the run that read a new forecast lost it until the next day. T1685's second try worked only for a gauge that
  had no forecast before.
- With ECCC's list of gauges down or cut short, gauges that joined the list since our roster was made left the app: five, one of them the
  Fraser at Prince George.
- "The water is still falling on the last day shown" was said by the day's lowest water alone. At 12 gauges of the feed of December 29 a new
  storm came later that same day.
- Where COFFEE's change is not told (T2082: today's peak may still come), its coming days were still worked out from that same comparison, so
  tomorrow could be lower than today before a flood.

## What it does now
- A forecast counts as new when it is not the very one kept from the gauge's last file; the next run asks for it again.
- Without a good list the last good list is asked together with the roster.
- The feed marks an end of a change `turned` where the forecast's last day ends 25% or more off it. The app then leaves the sentence out.
  No new words. An app or a feed from before reads the other as it did.
- Of a model whose change is not told, no coming day is under the reading, and it gives no arrow for the way there.

## Acceptance
- [x] `gauges.robust.test.ts`, `gauges.age.test.ts`, `gauges.peak-ahead.test.ts` (worker), `changeWords.test.ts` (core); they fail on the old code.
- [x] Over the 421 saved gauge files of December 29: the 12 gauges with the wrong sentence no longer say it.
- Not checked: a deployed worker; a storm day in the real app.
