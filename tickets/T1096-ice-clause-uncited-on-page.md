# T1096 — Methods: the page's ice-fishing clause carries no citation (the source is known to the pipeline only)

Status: IN REVIEW — owner: see ## Owner (built bfae0ab92; on the T1085 branch with one mini release re-cut; reaches anglers with the next data release).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1096 | Methods: the page's ice-fishing clause carries no citation (the source is in the pipeline only) | IN REVIEW | bfae0ab92 | owner: look at the before/after (pictures in chat); the next data release carries `cites` |

Source: 0.9.1 chat 2026-11-24 22:55, a "left" line of T1050 (PR #130): the ice clause the page prints is built in
`app/packages/ui/src/methods.ts` (`waysVM`, about line 96) with no Source line; the citation for the ice rule lives
in the pipeline only, so the reader cannot open where the words come from.

## Work
1. The pipeline writes the ice rule's citation into the water's method facts (the same shape other method lines use).
2. `waysVM` shows it as the clause's Source line, and the "All sources" sheet (T1036) lists it.
3. Test: a water with an ice clause has a source that opens; a clause with no citation fails the build check that
   already guards other printed rules (name the check in the PR).

## Acceptance
On Dick Lake the ice line's source opens the printed page it comes from. The test fails without the change.

Depends: T1050. Severity: low (the words are right; their source is not shown). Release: 0.10.0 (needs a data
release; owner 2026-11-28, see below). Model: Opus (pipeline + page contract). Size: S. Owner: no.

## Done (hardening lane, 2026-11-26, bfae0ab92)

**Cause.** The Methods tab's "Ways to fish" Source line cited each way's `by` (the rule allowing it) and nothing printed
under it. On Dick Lake after T1050 that is "Remove your ice hut before breakup." and "Warn others of your ice hole.",
the province's `zp:allowable_methods.r3` (B.C. Synopsis p.8, PDF page 10, lines 13–17: "ice fish with one line and one
lure, artificial fly or other terminal attractor. It is your legal responsibility to warn other people of the existence
of your ice hole and remove your ice hut before ice breakup."). The same held for every way's printed condition: a kept
ice count (`r2b`, Kootenay Lake's main body), spear fishing's "not for" / "allowed" clauses, the crayfish rule, angling's
downrigger and light.

**Built.** `pipeline/deliver/answers/gear.py` `resolve`: a way that prints a condition carries `cites`, `by`'s rule then
each condition's (who it is (not) for, its `while` clauses, its duties' rules, its `while_rules`, its devices and the
light's distance), the shape of a count's `cites`. Optional within gear 12 (as trout 5's `TRow.down`, T892): an older
release has none and the line cites `by` as before; an installed app ignores the new key. Core `methods.ts` `wayChips` /
`waysVM` put them on the ways Source line, so its Sources sheet and "All sources" (T1036, built from the drawn lines'
keys) list them; the pages do not move (all p.8 on a lake). The build check: the answers model every frame is validated
against at build (`model.frames.validate_section`, from `encode.py`) refuses a way that prints a condition without
`cites`, whose `cites` leave out a rule its `while` / `while_rules` / devices name, do not begin with `by`'s rule, or hold
no rule beyond `by` for its duties (`model/gear.py` `Way._what_it_prints_is_cited`).

**Tests.** `pipeline/tests/test_answers_gear.py` `test_t1096_*` (Dick Lake's rules: ice cites `[r2, the hut rule]`;
Kootenay's split adds `r2b`; a downrigger is cited under angling; the model's six refusals) and
`app/packages/core/src/regs/methods.test.ts` "(T1096) …" (the whole Source line VM with the duty rule; a release without
`cites`). Mutation-proved: no `cites` written fails the first, the model validator removed fails the second, the Source
line back on `by` alone fails the app test.

**Pictures.** Kamloops Lake, Jan 15, trout fixture release (after = the frame with `cites` as the changed pipeline writes
them): the ways Sources sheet lists 8 rules before, 16 after (the downrigger and light rules, `r2b`, the ice duties' rule,
the three spear-fishing clauses, the crayfish rule), light and dark.

## Left (2026-11-26; done 2026-11-28, below)

- The mini release re-cut: done 2026-11-28 with T1085's (one re-cut for both, one PR); see the note below.
- The acceptance on the live page (Dick Lake's ice line opening p.8 through `zp:allowable_methods.r3`) needs the next
  data release; proved here on Dick Lake's rules (Python) and the Source line model (app).

## 2026-11-26
Built by the hardening chat on a local branch of the main checkout, not pushed: the pre-push hook refused it because
`pipeline/deliver/answers/gear.py` changed and the mini release was not re-cut. Next: the re-cut under the lock (the
owner's yes below), push, review.

## 2026-11-28 (release 0.10.0 landing lane)
Folded into T1085's branch (`fix/T1085-ice-gear-hook-word-0100`) so both ice tickets take one fixture re-cut and one
gate run. Owner 2026-11-28 10:28, about T1085, T1096, T1214, T1221: "All of these (Leftovers I am not doing today, and why:) will go into 0.10.0 I think".

## Owner

- [ ] 2026-11-26 — Look at the before/after of the Methods tab's "Ways to fish" Sources sheet: every rule behind a line printed under a way is now listed (8 rows → 16 on Kamloops Lake) (pictures in chat).
- [x] 2026-11-26 — A build chat runs `python -m pipeline.tools.mini_release --write` (the fixture re-cut) once per branch, under the lock → "Yes" (2026-11-26; T1085, T1096, T1168)
