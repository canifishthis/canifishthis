# The owner's standing rulings

The answers that set a pattern (T1158). This page holds how the work runs and says where each other ruling is, in his
words (verbatim, his spelling), with the date and the ticket. **Before a default is offered or built, read the section
that covers its subject: a default that contradicts a ruling is not a default.** Find it in the list below or with
`grep -rn "<water or word>" docs/owner-rulings/`; don't read the pages whole. How the printed book is read, once
BUILT, is `pipeline/docs/RULINGS.md`; a ruling moves there in the change that builds it.

## How the work runs

- Everything Claude adds for review is a proposal, never a decision (2026-10-29).
- No silent fallbacks: a failure is shown, never hidden behind a callback (2026-11-03).
- The app is fully free; the goal is access (2026-11-19).
- Production commands are only his: he alone types `CONFIRM_PROD` (2026-11-22).
- Parser runs are his alone: Claude never starts the LLM parser or anything that spends credits (CLAUDE.md).
- Part names: every part of a water has a real name or a distance, never a number: "there should be no partt x of n
  nameas anywhewre in the app" (T1158; T780, 2026-11-20).
- Cloud work: five rules (Test on the Mac levels, what a change affects, UI by the ui-change skill, data builds read only,
  one ticket per thread): "All as proposed" (2026-12-17, T1614); they are in docs/runbooks/cloud-sessions.md.
- A split carries its own evidence: whoever adds or moves a cut writes, in the same change, the source, its exact words and link, why that
  point was selected, the alternatives and what speaks against it into the cut's `_note` in `cuts.json`. "make sure for all changes we add the
  evidence to the splits. themselves as they are consumed." and "make sure it is compiled as why it was the selected point and alternatives to
  the location if any exist" (2026-12-22, T1804).
- Questions after midnight wait for the morning, unless urgent: "questions uo to midnight is okay then batch them
  after (unless urgent)" (2026-11-25, T1159).
- An answer he gives in a planning chat and that is relayed verbatim counts as his yes for another chat's merge;
  irreversible deletes still need him directly (audit batch 3, "Standing rules").
- While he is away: what he already picked or answered merges after its full check and a second agent's review; NEW
  openings, new looks and open questions wait for him (audit batch 3, "Away rule from now on").
- Design decisions come as 2-4 whole options, A, B, C, each combining the parts that belong together (audit batch 3).
- One tributary logic for the book and DFO, unless DFO's own words say otherwise; fixes go in at the extent level, no
  special cases (audit batch 2, "Principles that came out of the audit").

## Where each ruling is

| page in `docs/owner-rulings/` | sections |
|---|---|
| `names-and-tributaries.md` | "A river on a unit or region line is in both (Campbell River)"; Rancheria; "Name bindings outside the printed unit": Mosquito, Bear (Mahood), Twin Lakes, Hall, McDonnel, Panther, McLennan; P1 tributaries through a lake; P2 Classified Waters licence; P3 printed unit; P4 Squamish; "The tributary principle and chains": Kinbasket, Buttle, Kootenay Lake, Whiteswan, Upper Arrow, DFO places |
| `audit-batch-2.md` | principles; P5 boundary points; P6 notes and spot rules; P7 Stellako, Hevenor, Station, Two Mile, Region 5 "other streams"; P8 steelhead on lakes; P9 marshes; P10 out-of-unit bindings; P11 the August and December book; DFO tributaries at head lakes; Kitsumkalum; creeks with no bank; side-channel labels; the one-offs O1-O17; lake zones |
| `audit-batch-3.md` | labels; Tamihi; gauges, feedback, storage, tester pictures, map key, banner; reserve and park cuts; Hatton, Caycuse, Snehumption, Little River, Quesnel, braid loops, Strathcona-Westmin; out-of-unit audit; lake zones and naming; review domains |
| `return-batches.md` | the map look; large text; lake zones B; no-access and Indigenous chips; naming; Turner, Tunnel, Capitol and Noons creeks; steelhead water; over-50 cm rules; MacMillan |
| `app-and-later.md` | the Facts map; the Conditions chart and pinned head; gear on a lake in two regions; drinking water and National Wildlife Areas; season questions (Gwillim, Seeley, "upstream of X", Creston, Morgan, Little Mitten, 42 ponds); river temperature colours; search's wait; known, not new |

## Owner
He reads these pages once and corrects anything that is not what he meant (T1158); after that a chat adds a ruling the
same turn he gives it, to the page of its subject (at most 150 lines a page: split by subject before that).
