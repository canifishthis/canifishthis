# T1085 — Ice fishing says "terminal attractor" where the Gear tab says "hook"; the page shows neither word consistently

Status: IN REVIEW — owner: see ## Owner (built e78f64f41 on fix/T1085-ice-gear-hook-word; reaches anglers with the next data release; the mini release re-cut is left).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1085 | Ice fishing says "terminal attractor" where the Gear tab says "hook" | IN REVIEW | e78f64f41 | owner: look at the before/after (pictures in chat); mini release re-cut before merge; the next data release carries the labels |

Source: the 0.9.1 chat, 2026-11-24, PR #130 (T1050): clause `zp:allowable_methods.r2b`.

## Work
1. Say what the printed rule calls it and what the app's Gear tab calls it; pick one plain word for the page, with the book's term in the source line.
2. Apply it wherever the clause is drawn; state the count of waters.

## Acceptance
before/after picture; a wording test.

Severity: low (wording). Release: 0.9.2. Model: Sonnet (Opus if the wording comes from the cascade). Size: S. Owner: no.

## Done (hardening lane, 2026-11-26, e78f64f41)

**What each says.** The book, B.C. Synopsis p.8 (PDF page 10), "Allowable Fishing Methods": "angle with one fishing
line to which only one hook, one artificial lure OR one artificial fly is attached" and "ice fish with one line and one
lure, artificial fly or other terminal attractor". The Gear tab: "One hook, lure or fly" (`answers.gear.summary_parts`);
the Methods tab: "Hook, lure or fly per line: 1." (`METHODS.SLOT_LABEL`). The two rules' labels, the title of their row
on a Sources sheet and of their own sheet: "At most 1 terminal attachment per line" (`zp:terminal_tackle.r6`) and "At
most 1 line (rod) per angler; at most 1 terminal attachment per line, while ice fishing" (`zp:allowable_methods.r2b`):
the slot's name, which no screen says elsewhere. "terminal attractor" itself is only in the rule's quoted words.

**Picked: "hook, lure or fly"**, the Gear tab's words, one table (`catalogue_parts/gear.py` `ATTACHMENT_NOUNS` /
`ATTACHMENTS`): the labels read it (`labels.count_noun`), the Gear tab's sentence reads its members, and the Methods tab's
line is generated from it (`pipeline.tools.emit.gear_words` → `app/packages/core/src/gearWords.generated.ts`, AGENTS 40).
The book's term stays in "The exact words" on the rule's sheet, under the new title. After:
"At most 1 hook, lure or fly per line"; "At most 1 line (rod) per angler; at most 1 hook, lure or fly per line, while ice
fishing". These are the corpus's only two rules with a `terminal_attachments_per_line` count.

**Waters.** r2b is the province's: every lake where ice fishing is allowed reads it (T1050 counted 590 of 1,116 gear
frames, 7,549 named waters and 702,682 unnamed lake / wetland sections in r-0aec88ed3edb); it is on a Sources sheet only
where a way's Source line cites it (T1096). r6 is the province's one-attachment rule, the Hooks row's source on every
water whose attachment count no zone or water rule beats (not counted: it needs the answers file of a build).

**Tests.** `pipeline/tests/test_gear_words.py`: both labels as whole strings, the plural, a set line; the Gear tab's
sentence and the emitted line. Mutation-proved: the label's noun table reverted fails two, the emitter's noun changed
fails the third (and `emit --check` refuses a hand-edited file). Pictures (Vedder River, trout fixture release; after =
the new labels in place of the release's): the Gear tab's Sources sheet and both rules' sheets, light and dark.

## Left

- The committed mini release must be re-cut before merge (`python -m pipeline.tools.mini_release --write`, then commit
  `app/packages/data/dev/mini-release`): `answers/gear.py` moves the card check's `code_sha` stamp (and the labels may
  move with the curated rules the mini chain reads), so pipeline-ci's "The committed mini release matches a rebuild"
  fails until then. Not run here: it is a build (atlas + deliver on the invented world), outside this lane's limits.

## 2026-11-26
Built by the hardening chat on a local branch of the main checkout, not pushed: the pre-push hook refused it because
`pipeline/deliver/answers/gear.py` changed and the mini release was not re-cut. Next: the re-cut under the lock (the
owner's yes below), push, review.

## Owner
- [ ] 2026-11-26 — Look at the before/after of the attachment rules' titles on the Sources sheet and the rule sheets ("At most 1 terminal attachment per line" → "At most 1 hook, lure or fly per line") (pictures in chat).
- [x] 2026-11-26 — A build chat runs `python -m pipeline.tools.mini_release --write` (the fixture re-cut) once per branch, under the lock → "Yes" (2026-11-26; T1085, T1096, T1168)
