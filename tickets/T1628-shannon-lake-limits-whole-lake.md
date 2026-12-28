# T1628 — Shannon Lake: the lake row's bass 8 and perch 20 hold on the netted-off part too

Status: IN PROGRESS — built 2026-12-28, waits for the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1628 | Shannon Lake: the lake row's bass 8 and perch 20 hold on the netted-off part too | IN PROGRESS | fix(T1628) | waits for the atlas and data build, the answers diff |

Release: this release
Affects: data

Roadmap: this release (`tickets/ROADMAP.md`). Model: Opus. Size: S.

Owner 2026-12-17 (T1627 Q5), verbatim: "B: lake limits hold (Rec.)"

## Why
Synopsis p.71 (PDF p.77) l.5: "SHANNON LAKE 8-11 Bass daily quota = 8, yellow perch daily quota = 20". l.6-8:
"SHANNON LAKE (netted off portion on the south end of the lake) 8-11 Trout daily quota = 1 Youth/Disabled
Accompanied Water May 1-Jun 15 (see page 4)". Region 8 (p.68): bass and yellow perch "0 quota, CLOSED TO FISHING
(see tables for exceptions)". The app links "SHANNON LAKE" to "Shannon Lake — proper" (wbk -23) only, so the
netted-off part (wbk -15) shows bass and perch closed. Breakdown: `tickets/archive/closed-2026.tar.gz:T1627-regs-audit-owner-questions.md` Q5.

## The change (curated, AGENTS A2 and 36b)
`data/curated/regulations/book_name_links.json`, the override whose criteria are `name_verbatim: "SHANNON LAKE"`,
region "REGION 8 - Okanagan", mus ["8-11"] (no `qualifier`):
- `"waterbody_keys": ["-23"]` becomes `"waterbody_keys": ["-23", "-15"]`.
- Add to its `note`: the owner's words above and "T1628: the lake row covers both pieces; the netted-off row adds
  its own rules on -15".
- Leave the netted-off override (`qualifier: "netted off"`, keys ["-15"]) as it is.
Back the file up first (A2) and diff to show only these lines moved; write through `curated_write` if a tool does it.

## Proof
1. Rebuild beside live (never the live atlas, rule 17); the reach run's per-rule bindings diff: only
   `shannon_lake.r1` and `.r2` gain wbk -15; nothing else moves.
2. Answers on wbk -15: bass 8 a day, yellow perch 20 a day, trout 1, youth/disabled only May 1-Jun 15. wbk -23
   unchanged. `pipeline.tools.audit.answers_diff` between the two releases lists only those.
3. A test pins it (through the anchors helper, not a raw id).

## Acceptance
The two answers above ship in the regulation correctness release; `node app/tools/check-tickets.mjs` passes.
Depends: none.

## Built (2026-12-28)
- The link holds both pieces. The entry's own `matched` too: the reach build reads that list, not the link, so the link alone changed
  nothing. Its `display_name` was "Shannon Lake — proper", which is wrong on the netted-off part: it is the book's "Shannon Lake" now.
- Test: `test_t1628_shannon_lake.py`, by the water ids (a lake part has no anchor). The rebuild and the answers diff are the Mac's.
