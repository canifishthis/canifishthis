# T1313 — Every gauge that reports level carries the level border
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1313 | Every gauge that reports level carries the level border | OPEN | — | next release: list the gauges that miss it, fix, pin |

Owner 2026-11-29 (Play Internal build 45): "All gauges that report level should have the indicator the border) so that we know level from flow only gauges".
Work: 1. list the gauges that report level today and which of them draw the border on the Conditions map (Level, Flow and Temp views); find why the others miss it. 2. the border follows one fact, "this gauge reports level", in every view and zoom, and the key names it. 3. a flow-only gauge never carries it.
Acceptance: a test over the gauge fixture pins border == reports level for every gauge; pictures of one level-only, one flow-only and one both-kinds gauge in the three themes.
Depends: none. Size: S. Owner: no. Default: n/a.
