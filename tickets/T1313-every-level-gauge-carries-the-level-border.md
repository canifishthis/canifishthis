# T1313 — Every gauge that reports level carries the level border
Status: IN PROGRESS — branch fix/T1342-app-polish (wt-polish), left (Claude): second review, merge, then the 0.11.0 APK check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1313 | Every gauge that reports level carries the level border | IN PROGRESS | 871923238 | second review, merge, the APK check |

Owner 2026-11-29 (Play Internal build 45): "All gauges that report level should have the indicator the border) so that we know level from flow only gauges".
Work: 1. list the gauges that report level today and which of them draw the border on the Conditions map (Level, Flow and Temp views); find why the others miss it. 2. the border follows one fact, "this gauge reports level", in every view and zoom, and the key names it. 3. a flow-only gauge never carries it.
Acceptance: a test over the gauge fixture pins border == reports level for every gauge; pictures of one level-only, one flow-only and one both-kinds gauge in the three themes.
Depends: none. Size: S. Owner: no. Default: n/a.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Built: one fact, `reportsLevel(row)` (data/panel.ts), stamped on every gauge dot as `level`; the ring follows it in every view and zoom. Muted flow-only dots lose the ring. Key line: "Ring: gauge reports level" (`LEVEL_RING_KEY`) in Flow and Level. Tests: gaugePoints.muted, gauge-ring, T636.legend. Shots of level-only / flow-only / both-kinds gauges in 3 themes still owed (phone).
