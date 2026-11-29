# T1322 — The map lags when panning
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1322 | The map lags when panning | OPEN | — | after 0.10.0: measure on a phone first; the fix may be the map engine decision |

Owner 2026-11-29 (Play Internal build 45, his phone): "laggy map when panning but that might be fixable by the mailbox switch?" ("mailbox" read as Mapbox by the planning chat.)
Work: 1. measure before anything: frames while panning on a mid phone and on his, on Rules, Conditions and Info, at three zooms; what costs (layer count, the colour expressions, labels, tile size, the depth bands). 2. cheap fixes in today's engine if the measurement names one. 3. feed the numbers into the Mapbox decision (owner 2026-11-28: decided right after 0.10.0); if the engine changes, this ticket is the before / after measure.
Acceptance: a recorded pan benchmark (device, build, frames) kept with the ticket; panning holds the target the owner sets from the first measurement.
Depends: the map engine decision (T1154 line). Size: M. Owner: sets the target. Default: n/a.
