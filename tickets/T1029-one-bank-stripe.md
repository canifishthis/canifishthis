# T1029 — One-bank DFO places: the one-side stripe on the Salmon map (T754 option B, the rest)

Status: IN PROGRESS — draft PR #112, independent review done (output correct; 1 HIGH + 3 MED + LOW); its fix round is built (fb32ed0b9, 9c561e10a, 60ed7424e, 94ba4543c; the owner's layer pick A: 39eb40e28). Built: look B from z13 on the Salmon map (`bk`) and the book's west half on the Standard map (Q6, `bs` → `bb`, from the salmon head alone); the 12 creeks closed, computed from the extent by FWA's side. Gates: atlas parity IDENTICAL, reach "no binding changed", bundle: exactly the 12 creeks differ, salmon head 101,518 B gz (gate 110,000); after the CRS fix the side atlas re-stamped: Kitimat "R-" → "RL", its 12 creeks unchanged. Owner: layering answered "A: cues above the stripe" (built, 39eb40e28); the undetermined-side creek answered 2026-11-27 "keep it closed" + a warning (built: the reach run and the release checks warn on each, `feat/T1029-one-bank-creek-warning`). Left: Q4 (designed), the device walk, the 0.9.1 data release (its atlas rebuild re-stamps the banks) and an app build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1029 | One-bank DFO places: the one-side stripe on the Salmon map (T754 option B, the rest; owner Q4–Q6) | IN PROGRESS — draft PR #112 (look B from z13; creeks closed by FWA side, computed from extents; Q6 the book's half on Standard, from the salmon head); review done, fix round built (CRS of the bank stamp, W46 refusal, tests); owner's picks built (layers A; undetermined creek kept closed + warned); Q4 (designed), device walk, 0.10.0 data release left | T754 | T754 (owner 2026-11-15 / 2026-11-22 / 2026-11-24) |

History moved by subject (the ticket holds the ask, the state and the owner block): `T1029-files/looks-and-questions.md` (the prototype, the v2 looks and the Q4-Q6 questions); `T1029-files/build-and-review.md` (what was built, the heavy gates and review #112).

Source: T754 (owner approved option B 2026-11-15 round 4; question 2 answered 2026-11-22 23:45, "Other bank: the water's
other rules"). T754 built the words and the verdict (5953ef057, eeb19b4f3): a placed one-bank place stands beside the water's other
places (`u`, `p[lid].side`), the stretch paints by the other bank's answer and the card shows the one-side caveat. What
option B also had is left here.

## Work
1. Bundle: per section of a placed one-bank stretch, which side of the DRAWN line the bank is (+1 right / -1 left of the
   exported line's direction), computed against the exact exported geometry, never assumed (T754 §3 B, §4: the Kitimat's
   west bank is the right bank looking downstream; FWA lines most likely run upstream).
2. App map: two runtime layers over `stream` (`line-offset` ± half width + 1 px) in the bank place's own colour that day
   (closed for the Kitimat), opacity by feature-state. Pictures for the owner first (light + dark, Kitimat at the signs).
3. Owner questions still open from T754: Q4 (a stripe along the route line inside a polygon reach), Q5 (the Kitimat
   bank place binds 12 unnamed tributary sections from its "(including tributaries)" heading, T807: should a one-bank
   place take tributaries? Tributaries: no bank caveat (review fix of #61); owner may revisit), Q6 (the synopsis `kitimat_river.r1`
   `side: west` gets the stripe too?).

Depends: T754. Size: M. Owner: yes (looks, Q4–Q6).

Review of #61 (accepted as is): the folded salmon row on the Kitimat stretch says "open" with no hint of the closed west
bank until the caveat is opened; this ticket's stripe is the planned cue.

## Owner answers (2026-11-24 morning, verbatim)
- The stripe itself (shown today vs stripe at z12/14/16 on the Kitimat at the hatchery signs): "Should make it more
  visible right now it isn't ?" — the pictured stripe is too faint; build it, more visible.
- Q4, a one-bank stretch drawn as a polygon: "Along the bank edge".
- Q5, the 12 side creeks the Kitimat bank place binds from "(including tributaries)": "No stripe on creeks and only
  tributaries on the one bank side get included".
- Q6, the rule book's own west-half rule (`kitimat_river.r1`, `side: west`): "Yes, stripe it too (Recommended)".

## Owner answers (2026-11-24 ~12:50, verbatim)
1. Which look: "B: split + closed dashes (Recommended)" — from zoom 13 up, the card carrying it below that.
2. What "included" means for the 12 side creeks: "Not sure, show me".

## Left
Q4 polygon reaches: designed, not built (above). The device walk (above). The 0.9.1 data release carries `bk`, `bs` and
the 12 creeks' closure, from an atlas the fixed stamp re-stamps (above: what it must show); an app build carries the
drawing. Owner question 1 above: answered 2026-11-27 (kept closed, warned; built).

## Q4 — LEFT (coordinator 2026-11-24: do not build now; build when the first case appears)
Owner's answer: "Along the bank edge". The measured rule (`v2-q4-bank-edge-*`, Kildala 1846283): the polygon's OUTER
ring, split where the route's two ends meet it; the arc on the bank's side of the drawn route (+1/-1 as `bank_side`);
minus where it touches another water polygon; minus the END CAPS (from each end, segments within 35° of square to the
route); islands (inner rings) never striped; written with the water on its right so the band sits inside the water.
Cost: a new `bank_edge` tile layer (the tile export) + a tile build + one runtime layer in the app. No one-bank place sits
on a polygon reach in today's data; the build prints `polygon_reach` (a typed reason, visible in the bundle log) when one
appears — then build it.

## Owner

- [x] 2026-11-25 — A creek of a one-bank place whose side cannot be read: keep it closed (as built, a proposal) or leave it out? → "keep it closed (for trib rules i assume) but one thing to note we should add a thing that warns us if this is ever a thing" (2026-11-27)
- [x] 2026-11-25 — One-bank stretch hid the line's own cues → "A: cues above the stripe" (2026-11-25).
