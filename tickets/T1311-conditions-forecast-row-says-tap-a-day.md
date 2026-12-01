# T1311 — Conditions forecast row says that a day can be tapped
Status: IN PROGRESS — branch fix/T1342-app-polish (wt-polish), left (Claude): second review, merge, then the 0.11.0 APK check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1311 | Conditions forecast row says that a day can be tapped | IN PROGRESS | 4e454ba42 | second review, merge, the APK check |

Owner 2026-11-29 (Play Internal build 45): "The conditions forecast needs some words that says click to view day or similar to that."
Work: a short hint by the forecast row (for example "Tap a day to see it"), plain words for a reader with English as a second language (T1283), inside the row's one fixed height; 2 to 4 wordings with pictures to the owner; built with T1304.
Acceptance: the hint shows on the map's row and the card's row in the three themes, moves nothing, and is read by a screen reader once.
Depends: T1304, T1283. Size: S. Owner: picks the words. Default: n/a.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Owner 2026-11-30: wording B, "Tap a day" (`BASIN_DAYS_WORDS.tapDay`), in the map forecast row's fixed key slot. The card's day list is a list of rows that look like buttons; no hint added there.
