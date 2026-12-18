# T1365 — Four new web JS crash kinds (three on 0.10.0 in production, one on staging 0.11.0): triage each

Status: PARTIAL — f80d4555's cause fixed 4a5b4ae95 (browser-proved); classed 2026-12-02; the rules worker's cause and the crawler / expected classes in PR fix/T1361-android-add-crash-and-info-batch (commit 5bf10a066); f80d4555 not fixed (cause not found); left (Claude): see the row Into 1.0.1 (owner 2026-12-15, T1599: small leftovers, "split").

Planned before T1614: NEXT update, not the 0.11.0 patch (owner 2026-12-02, asked in the 0.11.0 patch chat; the patch carries only T1361's fix).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1365 | Triage four new web crash kinds (rules worker, feature-state expression, isContextLost, Script error) | PARTIAL — 3 of 4 done; rest 1.0.1 | 5bf10a066, 4a5b4ae95 | 1.0.1: f80d4555 FIXED 4a5b4ae95 (keepStateful, browser-proved by app/tools/state-paint-proof.mjs); left:  deploy the feeds worker to STAGING then (owner) production; watch 7 days; plus T1017 (merged) |

Release: this release
Affects: web app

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
- 2026-12-08, the same family again (owner: "1 joins T1365"): production crash ecc016c1680d42a1 (web 0.11.0 build 47,
  release r-cb33c6f1a341, 2026-12-07 22:44 UTC, one install, route map, not fatal): `TypeError
  this.expression.interpolationFactor is not a function`, stack `setUniform <- setUniforms <- draw <- line <- renderLayer
  <- render <- _render` (MapLibre drawing a LINE layer: a paint value whose expression object is not the kind the
  program's uniform binder expects). With f80d4555 and T1017's f529f965 that is three one-offs of a style value of the
  wrong kind; one reproduction should cover all three. Worked after 0.12.0 with the web items.
- Check `GET /crashes?class=all` after the feeds worker is deployed (staging first): the owner deploys production.
## Acceptance
Each of the four has a class and a line in this ticket; none of the "ours" kinds comes back in the next 7 days of reports.

## Merged in 2026-12-04 (T1412)

### T1017 — Two one-report defects to locate: `expression.evaluate is not a function` (web) and iOS "Unable to open URL" on Runs (from T1017-two-single-report-defects-to-locate.md)
Status was OPEN, next release batch; no commits. Source: T1005 triage (production `GET /crashes`, 2026-11-22). Depends:
T1008 (source maps) for item 1. Size S each. Owner: no.
1. `f529f96593774436` (web 0.8.4, 2026-11-21 02:50 UTC): `TypeError: this.expression.evaluate is not a function` in
   MapLibre's `updatePaintArray` <- `setFeatureState` <- `coalesceChanges`: a feature-state write on a paint property whose value
   is a plain constant, likely a look change replacing a data-driven paint with a constant while feature-state writes are
   queued. Left: map it with the 0.8.4 source map, find the caller, fix it where the paint is set; a test with a
   feature-state write after the paint changes. NOTE: this is the same message as T1365's f80d4555ca11ac0 (not found
   there either; two reports of one defect, plus T1005's), so work it together: a browser repro with a mode switch
   during a tile burst.
2. `7db2e9aa9ab7dbbc` (iOS 27.2.1, 0.8.3 build 40, route `runs`): `Unable to open URL: ...` where `Linking.openURL`
   refused a link from the Runs tab (a source's link: PSF / DFO). Left: list every link Runs can open and try each on the
   iOS simulator; fix the one iOS refuses (a scheme, an unencoded character); the error should say which link. (The Runs
   tab is being replaced by the Info tab, T1189; check the links on the Info tab's Fish runs section.)
Owner lines: none.

## 1.0.1: f80d4555 (and f529f965, ecc016c1) read in MapLibre's source (2026-12-16, maplibre-gl 6.19.0)
Not a browser repro, but the throw site is now exact: `ProgramConfiguration.updatePaintArrays` (`dist/maplibre-gl-dev.mjs`,
~line 17734) tests `binder.expression.isStateDependent` on the binder's OLD expression, then sets
`binder.expression = layer.paint.get(property).value` (the layer's CURRENT paint value) and calls `binder.updatePaintArray`,
which calls `this.expression.evaluate(...)`. When a tile's binder was built for a feature-state expression and the layer's paint
has since become a plain constant (a colour-mode switch on a feature-state layer: our modes flip a property between a
constant and an expression), the new `.value` is a number or colour, so `evaluate is not a function`. The same swap with a
different binder kind gives `interpolationFactor is not a function` (the line draw). So: ours to keep stable, MapLibre's to
guard. A fix on our side keeps a feature-state layer's paint property an expression in EVERY mode (a constant written as a
state-dependent no-op such as `["case", ["boolean", ["feature-state", "_"], false], c, c]`); it costs a per-feature binder on
layers that had a uniform, so it needs a browser run (tile burst, mode switch, frame time) before it ships: not done here.

### Fixed 2026-12-16 (4a5b4ae95)
`packages/map/src/state-stable.ts` `keepStateful`: the live web map's two paint writers (`layerHandle.setPaint`, the theme restyle) write a constant over a feature-state paint as `["case", <never-true feature-state test>, c, c]` (a zoom ramp keeps its ramp on top), so the property stays state-dependent in every mode. The phone map is handed a whole style JSON per look and needs no such step. Proof: `node app/tools/state-paint-proof.mjs` (headless Chrome, the app's maplibre-gl 6.19.0): the old write raises `this.expression.evaluate is not a function`, the new one raises nothing. The real race (a tile parsed under the old paint arriving after the switch) did not fire in repeated tries, so the proof opens that window by hand; the throw and its cause are the reported ones. Left: the feeds worker deploy (staging, then the owner's production) and 7 days of reports without f80d4555, f529f965, ecc016c1.
