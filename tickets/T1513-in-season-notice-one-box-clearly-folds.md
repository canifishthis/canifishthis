# T1513 — An in-season notice is one box that clearly opens and closes

Status: IN REVIEW — owner: see ## Owner (check the in-season notice on rc.3); merged #801 #815

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1513 | in-season notice: header and text in one frame, an obvious open/close control, no dangling "· see" | IN REVIEW | 744bfe20e, 520dda72b | owner: check the in-season notice on rc.3 |

Source: owner 2026-12-09, phone screenshot of Pitt River (Garibaldi Park boundary → Source) → Rules (0.12.0 Play
internal, versionCode 52), verbatim: "Be more obvious one is under the other here Hard to tell it collapses it etc."

What the screenshot shows (Android): under the "Closed all year" and "In Garibaldi Park" tags, a yellow header box
"⚠ In-season change (since Aug 13, 2025) · see" with a small up-chevron; a GAP; then a second yellow box with the
text ("⚠ In-season change (since Aug 13, 2025): The Bull Trout Reward Tagging Program ... no longer being issued",
"Where: Upstream of Pitt Lake inlet", "Shown as posted; the answers on this page do not include it yet.", Source).
Read as two separate notices, the second does not look like the first one opened; the title is said twice; the header
ends in a dangling "· see"; the chevron is the only sign it folds. Lower down, the Salmon and game fish block says
"See the in-season notice above".

What to do:
1. One frame: the header and its text inside the same box (no gap, one border), the text indented under the header.
2. An obvious control: "Show the notice" / "Hide" words beside a larger chevron, the whole header a 48 dp tap target.
   The title said once; no "· see" stub (fix the words where the collapsed header is built).
3. Collapsed, the header says what it is in a few plain words (ESL readers). Same component for every in-season
   notice, phone and web; the ui-change skill; pictures as options A-D. A test: one frame, one title, the toggle named.

## Owner
- [x] 2026-12-10 — In-season notice (Q15: A Hide/Show at right / B button row at bottom / C big arrow at left) → "A: Hide/Show at right (Recommended)". A.
- [ ] 2026-12-11 — Check the built pick on the 0.12.1 internal rc (pictures in the PR); merge follows a second-agent review.

## Built (2026-12-11, lane L1 of the 0.12.1 sweep)
- built (A): one box, the title said once, "Show" / "Hide" with a 20 px chevron at the header's right, the header a 48 px press; no "· see".
