# T1164 — First patch: the low findings of the two independent 0.10.0 audits (walk outflow guard, distance words, privacy list, an error boundary)

Status: PARTIAL — item 1 built (0e63889ef, ec748430d, 1c35257ee, 351987f66) and its follow-ups (1.0.1, cloud); item 2 built, its binding diff waits for the Mac; left (Claude): items 3-4

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1164 | First patch: the low findings of the two independent 0.10.0 audits (walk outflow guard, distance words, privacy list, an error boundary) | PARTIAL — items 1, 2 built | 0e63889ef, ec748430d, 1c35257ee, 351987f66, 373c2ce1d, 035e9a4f0, d80a012ee, 2a871765d | item 2's binding diff on the live atlas (Mac); items 3-4 (distance words, in-season diff); crash/3 needs the feeds worker deployed before an app that sends it (owner: production); S–M |

Release: next release
Affects: both apps

Source: the two independent read-only audits of 0.10.0 on 2026-11-25 night (notes: `tickets/archive/night-notes-2026-11-25.tar.gz`
`audit-0100-app.md`, `audit-0100-pipeline.md`). Their HIGH and MED findings were handled in the release that
night (the tidal-stretch crash in the part-names change, fixed in its lane before any push; the privacy page's
"0.9.1", PR #270; the in-season comparison run before production). Verdicts: the pipeline side "ship, no HIGH"
(all 56 sections T1146 gained were hand-checked: each channel ends with exactly its river's rule set; `--prod` /
`--final` cannot ship a tree other than the tested rc); the app side "ship after the crash fix"; a 0.9.0 app
reads the 0.10.0 formats and the reverse. These are what was left:

## Work
1. BUILT 0e63889ef, ec748430d, 351987f66 (`ScreenBoundary`, `Shell.tsx` `screen(…)`, a boundary per menu page, one for the sheets, search and the map key, a root one; `check-no-render-throw.mjs` with 7 listed throws in 6 functions, each with a count and reason). The app had no React error boundary, so any throw in a render path is a full crash (the tidal-stretch case
   showed it): a boundary per screen with a shown message and a report; a lint or test that new render-path code
   does not `throw`.
2. BUILT 373c2ce1d (1.0.1, cloud, `tributaries.A_SIDE_CHANNEL_INTO_ANOTHER_BASIN_STAYS_OUT`, POLICY_VERSION 59, RULINGS T25): below a
   channel, through lakes, the first stream must be walked water or of the reach's or the channel's item's code; else (or no
   code) the channel stays out with what feeds it; a channel into a pond with no outlet is taken as before. Left (Mac): the
   binding diff against live (rule 63), before it merges. Was: T1146's walk has no outflow guard (`tributaries.py:1154-1159`): a channel that drains into another basin can
   take the river's rules (MacMillan Creek's channel into Diana Lake; no visible change today, it already carries
   the Skeena bait ban). The owner, 2026-11-27/28 (OWNER-UNFILED "T1146 follow-ups"): the channel is NOT Skeena water and
   does not take the Skeena River's own row; built here, after 0.10.0, unless he pulls it into the re-cut.
3. T1140's distance words (`side_channels.py:273-275`, `164-170`): a channel that leaves the river and flows into
   another named water is measured from its far end; the "nearest" wording has no distance cap; "into <Lake>" can
   name a lake the channel flows OUT of; the orientation uses the nearest section below by distance, not the one
   directly below. No instance known in 0.10.0's data.
4. In-season notices go through T1146's walk (`pipeline/regs/inseason/points.py:241`) and are not in the binding
   diff: the comparer written that night (`inseason_diff.py`, in the notes archive) becomes part of the diff tool.
5. The privacy page's list of website scripts leaves out the /gauges search (`app/tools/seo/html.ts:302`; with
   T1148); the owner's list in `T1098-shots` still reads 0.9.1.
   - 2026-12-16 (1.0.1): CHECKED, already done: the page's "This website" list names the river gauges page's gauge-search
     script since 596672628 (T1148); `app/tools/seo/site.test.ts` (`NAMED`, `gauges-find`) fails when a script the pages ship
     is not named. Nothing left in the code; the `T1098-shots` list is not in this repo and is left open.

Item 1, left (Claude), added after the build (root boundary: ec748430d):
- BUILT 035e9a4f0 (1.0.1, cloud): the throw gate follows calls across files (`calledThrows`: one TypeScript program, each call or `new`
  in a render path followed through imports, a `try` on the way stops it). It found 90 throws in 70 functions (core's
  presenters, the map's style and theme readers, sprites), read one by one: all contract assertions, listed in `CALLED` by
  kind. About 8 s more in `pnpm check`.
- The real Shell IS rendered with a throwing screen now (`ScreenBoundary.shell.test.tsx`, the Spots tab, on NavRail.shell's setup:
  fixture source and regs loader, map stub). Not covered: a throwing screen inside a water's page (WaterModeHost) or a spot.

Finds from the independent review (1.0.1, cloud):
- CHECKED, not so: a held water pane does not hide its fallback. The faulted view's waits are cleaned up with it, so the
  hold ends in the same commit; pinned by `ScreenBoundary.focus.test.tsx` (a fault in a held pane, and on its first draw).
- BUILT d80a012ee: on the web a focus the fault took away goes to its Try again (`faultFocus.web.ts`); focus held outside it stays.
  A phone is left as it was (`faultFocus.native.ts`); a screen reader's focus after a fault is not checked on a phone.
- CHECKED by reading `App.tsx`: every listener its effects add returns its removal (AppState, taps, app links, the update
  service, sinks), so a remount on the root Try again does not add them twice. No test runs the real `App` remount.
- BUILT 2a871765d (owner 2026-12-17, below): crash/3 carries `boundary`, the screen whose boundary caught the fault (core `caughtBy`;
  the worker takes crash/1-3); the privacy page names it (proposed words). The production worker must take crash/3 before an
  app that sends it ships (A7: the owner deploys). Was: the report cannot say which boundary caught a fault: `reportFailure(error)` carries only the error (the payload is kind, name, scrubbed message and stack, and the route's screen kind). Adding the screen name needs a place in the crash payload and its scrubbing rules.

Left, finds from a retired restart page (2026-12-03): `gear.count_nouns` / `statics.countNouns` is read by nothing in core; Kamloops Lake's ice-fishing way in the trout fixture release prints "Lines: 1.".

## Acceptance
Each item has a test that fails without it. Severity: low each; item 1 medium. Model: Opus (1-4). Owner: no.

## Owner

- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
- [x] 2026-11-28 — MacMillan Creek channel into Diana Lake (item 2), his words about 00:30: "so we jsut decided that
  macmillan doesnt get skeena riles so this is mute". The planning chat reads this as settled.
- [x] 2026-12-17 — Should a crash report name the screen whose boundary caught the fault (a new report field)? His words:
  "Yes we should". Built as crash/3 `boundary`.
- [x] 2026-12-17 — Keep the crash/3 commit as `feat` (a minor bump) and the privacy page's new words? His words: "No we can
  make next release 1.1.0 ... Fine with me. Privacy too". Kept as `feat`; the words are approved.
