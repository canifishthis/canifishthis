# T1551 — The White Sturgeon licence line reads as part of Sturgeon; maybe the same for salmon and steelhead

Status: IN PROGRESS — left (Claude): phone pictures of the sturgeon licence sub-line, on rc.3; the owner picked C, salmon and steelhead 'not now'; merged #866 #873

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1551 | The licence line under White sturgeon sits visibly under that fish (inset or tied to it); ask whether salmon and steelhead get their licence line the same way | IN PROGRESS | feat/T1550-T1552-regs-content | Claude: phone pictures of the sturgeon licence sub-line, on rc.3; the owner picked C, salmon and steelhead 'not now' |

Source: owner 2026-12-13 ~02:50 UTC (rc.2, internal), verbatim: "the text under white sturgeon for the license should be maybe
inset a little bit or just made to look like it is under sturgeon better. also similar we should have license text show up for
salmon and steelehad maybe too in a similar way? im not sure...."

Where: the White Sturgeon Conservation Licence line bound to a water's sturgeon rule (`core/src/regs/waterbook.ts` header: "the
White Sturgeon Conservation Licence (p.7, the licences page)"; fixture `ui-native/src/regs/fixtures/vedder_515.json`
"White Sturgeon Conservation Licence ›").

Two questions for the owner, each with options BUILT in the app and shot (web first, then phone), Today included:
1. The sturgeon line's look: A inset under the fish's row (indent to the fish name), B joined to the fish's block (same card,
   a rule above), C the line as a sub-line of the fish name (smaller, muted), D Today.
2. ("im not sure") salmon and steelhead: show their licence/stamp line the same way (Salmon Conservation Surcharge Stamp;
   Steelhead Conservation Surcharge Stamp, where they apply) — A yes, the same look as the sturgeon pick; B no, Today. The
   stamp facts come from the synopsis licences page only (no invented rule; ask before adding content).

## Q2 facts (checked 2026-12-12)

The stamp facts exist as licence documents in the licence answer (`salmon_stamp`: needed to keep salmon, p.7 licences page; `steelhead_stamp`:
needed to fish for steelhead, even to release them), and `pipeline/deliver/answers/stamps.py` already turns them into "You need <document ›>
<when>" lines on a group tree's kind, a released not-kept line and an Other fish row (that is the sturgeon line; a released steelhead on a
group card shows its own, e.g. the Anderson River). The Keep tab's Salmon fold and the trout table's Steelhead row (built outside `stamps.py`)
carry no such line, so "A yes" needs Python to emit them (and the owner's word for the line), not an app-side sentence: NOT built; default Q2 = B (Today).
Proposal scaffolding to delete once he picks: `ui-native/src/regs/stampLook.ts` and the `look` branch in `KeepBlocks.tsx` (`SpeciesRows`).

## Owner
- [x] 2026-12-13 — T1551 Q1: how the White Sturgeon licence line sits under its fish (A inset, B joined block, C sub-line, D Today)? → "C sub-line" (2026-12-13)
- [x] 2026-12-13 — T1551 Q2: also a licence line for salmon and steelhead (A yes, B not now)? → "B Not now (Rec.)" → nothing built (2026-12-13)
