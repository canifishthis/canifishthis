# T1508 — A lake's fish runs say that dams are not taken into account

Status: IN PROGRESS — left (Claude): device pictures of the lake runs dam line and the "Where this comes from" fold, on rc.3; merged #802 #814

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1508 | lake runs carry a plain line: dams are not counted (Stave Lake shows runs a dam blocks) | IN PROGRESS | PR #814 | Claude: device pictures of the lake runs dam line and the "Where this comes from" fold, on rc.3 |

Source: owner 2026-12-09, verbatim: "also runs in lake should say the runs do not consider dams on the lake. like
stave lake shows runs but the dam clearly stops runs now."

What happens: Stave Lake (Region 2) shows salmon runs on its Facts / Runs, but Stave Falls and Ruskin dams block fish
passage today. The runs come from a source that does not model dams.

A river already says it: Stave River → Facts (owner screenshot 12-09) prints "There is a dam on this river. Fish may
not get past the dam. The app's fish map does not include dams." twice (under the cards and under "How far fish can
swim up"). So: reuse that one line for lakes (one source of the words), and say it once per page, not twice.

What to do:
1. A plain line wherever a lake shows runs (Facts, the Runs key): e.g. "These runs do not take dams into account."
   Short words for ESL readers; the owner picks the words (options A-D). Same on the web.
2. Find the runs source and say in the ticket why it ignores dams (the data's own note, quoted), so the line is true.
3. Later, not in 0.12.1 unless the owner says so: use the fish-obstacle data (the Layers "Fish obstacles": dams,
   culverts) to mark runs above a dam with no passage. Never drop or hide runs without the owner (ask before
   filtering content, owner 10-28).

## Owner
- [x] 2026-12-10 — Lake runs and dams (Q19: A short line below / B river words / C short line above / D two sentences) → "yes to short line but also there is SOOOOO much text in the bit above where it says that we dont need that much text there we can just have it in a collapsed menu and instead be breif where it is from is something no one cares about...". A, and the long text above the runs (where the data is from) folds into a closed menu with a brief line in its place (round 2).
- [x] 2026-12-10 — Runs text (Q37, round 2: A short line + one fold / B no line + one fold / C short line + two folds) → "A: short line + one fold (Recommended)". A: "Tap a fish to see its runs." on top, one closed fold "Where this comes from", the dams line stays in view.

## Built (0.12.1 sweep, lane L3)
a lake's runs say "These runs do not take dams into account." below the table (core `lakeRunDam.ts`); the runs table opens with "Tap a fish to see its runs." and one closed fold "Where this comes from" (river line, counts note, credit).
