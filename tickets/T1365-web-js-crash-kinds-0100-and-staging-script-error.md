# T1365 — Four new web JS crash kinds (three on 0.10.0 in production, one on staging 0.11.0): triage each

Status: PARTIAL — classed 2026-12-02; the rules worker's cause and the crawler / expected classes in PR fix/T1361-android-add-crash-and-info-batch (commit 5bf10a066); f80d4555 not fixed (cause not found); left (Claude): see the row

Release: NEXT update, not the 0.11.0 patch (owner 2026-12-02, asked in the 0.11.0 patch chat; the patch carries only T1361's fix).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1365 | Triage four new web crash kinds (rules worker, feature-state expression, isContextLost, Script error) | PARTIAL — 3 of 4 done | 5bf10a066 | f80d4555: reproduce in a browser; deploy the feeds worker to STAGING then (owner) production; watch 7 days |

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
## Classes (2026-12-02)
- 28bea43655db815f, the rules worker's `no message`: **ours**. FIXED in this change: the failure now carries the `error` event's message and file:line:col, or says the event had none of them (the worker script did not start / was blocked: a `blob:` worker refused by a policy or extension). The fallback to the page's thread is unchanged. `workerFailure`, tested.
- f80d45554ca11ac0, `this.expression.evaluate is not a function` (MapLibre `updatePaintArray` ← `setFeatureState` ← `_tileLoaded`): **ours or MapLibre's, NOT FIXED, cause not found**. Checked from our side: the generated style's paint and every value a look sets in every mode of every layer and theme are constants or expressions, none is `undefined`, `null`, a legacy function object or a stray array (`paint-values.test.ts`, new). Every feature-state layer's paint flips between a constant and an expression on a mode switch by design, so a MapLibre race (a binder built for the old paint while a tile loads) is the reading; it needs a browser repro with a mode switch during a tile burst. Seen twice in total (T1005, this one); left open below.
- 023480cf56445775, `r.isContextLost is not a function` in `<obscura:bootstrap>`: **crawler**. The worker's class now says `crawler` for a stack with an `<obscura:` frame (`CRAWLER_SIGNATURES`, tested); the message alone stays a defect, since a real browser's WebGL fault of ours would say the same, so `GET /crashes` stops listing it as a defect.
- 2a38ba13645968dc, `Script error.`: **expected**. A cross-origin script's withheld error; all our scripts are same-origin, so it is a foreign script's (an extension). Classed `expected` (exact message only); no fix of ours.
## Left
- f80d4555: reproduce in a browser (a mode switch during a tile burst on staging) and file the MapLibre issue or the guard, or watch 7 days for a repeat (acceptance).
- Check `GET /crashes?class=all` after the feeds worker is deployed (staging first): the owner deploys production.
## Acceptance
Each of the four has a class and a line in this ticket; none of the "ours" kinds comes back in the next 7 days of reports.
