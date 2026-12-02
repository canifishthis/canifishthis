# T1365 — Four new web JS crash kinds (three on 0.10.0 in production, one on staging 0.11.0): triage each

Status: OPEN — read from the workers 2026-12-02; all four are `platform: web`, non-fatal; none is a phone crash

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1365 | Triage four new web crash kinds (rules worker, feature-state expression, isContextLost, Script error) | OPEN | — | class each: fix, crawler or expected; fix the ones that are ours |

Source: `python -m pipeline reports --since 2026-12-01` (2026-12-02). Production, 0.10.0 build 45, release r-cdf4f2afe5fe, route `map`:
- 28bea43655db815f (1, 12-02 01:20): `Error regs rules: the rules worker failed: no message; the rules are inflated on the page's thread` (one install f5c6984f…). The worker's `onerror` carries no message: the page falls back to inflating on its own thread, which is said but the cause is not.
- f80d45554ca11ac0 (1, 12-02 01:16, same install): `TypeError this.expression.evaluate is not a function`, stack `updatePaintArray ← setFeatureState ← initializeTileState ← _tileLoaded`: a paint property whose expression is not an expression object when a feature state is set after a tile loads (a style swap or a bad layer property?). T1005 listed the same message once.
- 023480cf56445775 (1, 12-01 01:45, install e8949a25…): `TypeError r.isContextLost is not a function`, frames in `<obscura:bootstrap>`: a headless renderer without a real WebGL context, probably a crawler that the crawler class missed (T1005's one-install renderer).
Staging, 0.11.0 build 46, release r-cb33c6f1a341:
- 2a38ba13645968dc (1, 12-02 16:03, install 4a9c9a0f…): `Error Script error.` with one frame: a cross-origin script error with no detail (a browser extension or an unreadable script).

## Work
1. For each, decide a class and write it down: **ours** (fix and test), **crawler** (add the signal to the worker's crawler class so it stops arriving as a defect), **expected** (class it, say why).
2. 28bea4…: make the rules worker's failure say why (its `error` event's filename/line, or the load failure) so the next report has a cause; do not change the fallback. f80d45…: find the paint property the style gives a non-expression value and the swap that makes it, with a test on the style.
3. Mark the worker class so `GET /crashes` lists only defects that are ours. Reuse T1005's lane-L5 worker classes where they fit.
## Acceptance
Each of the four has a class and a line in this ticket; none of the "ours" kinds comes back in the next 7 days of reports.
