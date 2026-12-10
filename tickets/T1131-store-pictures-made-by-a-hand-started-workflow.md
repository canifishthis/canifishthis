# T1131 — The store pictures are made by a GitHub workflow started by hand

Status: IN PROGRESS — the workflow is written; the Linux render proof is the next step
CI/CD part folded into T1493 (owner 2026-12-09): the Linux render proof; see tickets/T1493-files/folded.md. The rest stays here.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1131 | The store pictures are made by a GitHub workflow started by hand | IN PROGRESS — the workflow is written; the Linux render proof is the next step |  | owner 2026-11-25: "yes", and "can be part of new repo transfer"; plus T1113 (merged) |

Source: owner 2026-11-25 in the store content chat (relayed): he asked "should picture generation be a gha?", the
store chat recommended it, he answered "yes". Not started. Related: T1072 (the picture set), T1076 (`site.mjs`
builds the store-shots export), T1127 (the push list), T1128 (ends with a play-phone frame 3 reshoot, which this
workflow could do), T1113 (the salmon scene tied to live notices), `no-github-schedules`.

Owner, same day, relayed by the store chat: "can be part of new repo transfer". So the repo-move chat (roadmap row
3) builds it after the cutover, as a step after T1120, written for the new address (canifishthis/canifishthis) and
its standard runners; not its own release item.

Owner 2026-11-25 about 13:58, asked by the repo-move chat whether it takes this after T1120, verbatim: "yes and it
should use the android or webapp images to generate apple aspect ratio images too". Planning chat's reading (his to
correct): the App Store sizes (6.9" and 6.5") come out of the same workflow run and the same Android / web-app
renders as the Play ones, with no iPhone simulator or Mac runner; today's tool already draws every size from the
web export, so the workflow keeps that and must not grow a separate iPhone path. A check in the run says each App
Store picture has Apple's exact pixel size.

## What
A `workflow_dispatch` workflow, never on a schedule and never on PRs: it builds the store-shots web export
(`EXPO_PUBLIC_STORE_SHOTS=1`), runs `node app/tools/store-shots.mjs --theme light` for all targets, and opens a PR
with the changed pictures, with a contact sheet as an artifact or PR comment. Inputs: optional `scenes` and `only`
(the tool's `--scenes` / `--only`), so one frame can be redone.

## Why
A clean checkout each run (the 34 leftovers of 2026-11-25 cannot happen), off the owner's Mac (no contention with
heavy jobs), one Chrome and one font set every run, and the pictures are reviewed in the PR. By hand only: the flow
and salmon frames show live data, so every run changes about 20 pictures and a person has to look at them (each
round this week found something no check caught); needed about once per release.

## Work
1. First, before anything else: prove the map frames render on a Linux runner (headless Chrome without a GPU,
   software GL) and that the tool's checks pass there (20 km scale, out-of-coverage band, watershed name). Not
   verified. Expect every picture to change slightly on the first run (Linux text rendering against macOS); the
   owner looks at the first set.
2. The workflow, on standard runners only (Actions stays free on a public repo), with the least permissions that
   can open a PR; no store keys: uploads stay the owner's.
3. The runbook's reshoot step names the workflow; the local command stays as the fallback.

Acceptance: a run started by hand opens a PR whose pictures pass the tool's checks and the size check; a run with
`only` set changes one frame; a failed check fails the run with the frame's name. Severity: none (tooling). Model:
Sonnet. Size: S–M. Owner: yes (looks at the first Linux-rendered set).

Added 2026-11-25 (iOS chat): Apple refused the 6.9" set and now requires the 6.1"/6.3" size (1206 x 2622); the
native set at that size is the store chat's PR #238. The workflow makes every size the push list names, that one
included, and its size check is the list's.

Left, from a retired restart page (2026-12-03): the `open_pr` test (after the owner's org switch "Allow workflows to open PRs"); two low review items: a run from a non-main branch carries that branch's commits, and a rerun collides on artifact and branch name.

## Merged in 2026-12-04 (T1412)

### T1113 — Store pictures: the salmon scene depends on one water's live DFO notices and fails out of season (from T1113-store-shots-salmon-scene-tied-to-live-notices.md)
Source: store content chat 2026-11-24 23:50: store-shots scene `19-regs-salmon` fails today because the Vedder page has no
"Salmon (DFO)" block (live notices change through the season). The scene is not in the current set, so nothing is
blocked. Status was OPEN, with T1072 or 0.10.1; no commits. Depends: T1076. Severity low. Model Sonnet. Size S.
Left:
1. The scene runs against a pinned state (a frozen feed fixture and a set date, as the store video ticket T715 asks for
   the video), not the live feed, so it renders the same in any month.
2. Check every other scene for the same tie to live data or today's date; list them in the PR.
3. The reshoot fails with the scene's name and the missing block, as it does now (keep that).
Acceptance: the salmon scene renders on any date from a fresh checkout; no scene reads a live feed.
Note: this workflow's hand-started runs show live data too (see T1131 above), so the pinned state serves both.
Owner lines: none.
