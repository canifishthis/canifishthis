# T2041 — Android: one kind of notification turned off in the phone is said, and does not count as fired

Status: DONE — merged 2026-12-26 (452689c93, PR 1440)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2041 | Android: one kind of notification turned off in the phone is said | DONE | 452689c93 | — |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-26 (r109-less-2).

| what was wrong | fix |
|---|---|
| with only "Gauge alerts" turned off in Android's settings, the app said "This phone lets the app notify you." | the gauge alerts' part says so, with the button to the phone's settings under it; the same after a save at a gauge |
| the alert said "Last fired" with a time, and nobody saw it | an alert of a kind that is turned off does not count as fired |
| the other three kinds (stocked lakes, new data, new app version) had the same fault | held and said in the same way; new data is not marked as told, so it is told once the kind is on again |

An iPhone has one switch for the whole app, so nothing changes there.

## Owner

- [x] 2026-12-26 — isbug-r109-less-2: yes, "Gauge alerts are turned off in the phone’s settings, so none can be shown."
- [x] 2026-12-26 — the same sentence for the other three kinds (`NOTIFY_WORDS.kindOff`), q-words-141: "Yes, for all kinds".

## Test on the Mac

None before the merge. In the Android phone pass: turn off only "Gauge alerts" in the phone's settings for the app, come back to
More → Notifications: the line and its button stand in the Gauge alerts part. Turn it on again: the line goes.
