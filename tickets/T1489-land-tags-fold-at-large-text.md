# T1489 — Water page: the land tags take the top of the page at large text; fold them into one tag

Status: IN PROGRESS — left (Claude): device pictures of the folded land tags at normal and largest text, on rc.3; merged #726 #802 #806 #814

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1489 | Water page: the land tags take the top of the page at large text; fold them into one tag | IN PROGRESS | PR #814 | Claude: device pictures of the folded land tags at normal and largest text, on rc.3 |

Source: owner, 2026-12-09, on the T1481 sweep's Android picture at font 2.0 (`T1489-files/owner-android-font2-land-tags.png`,
Coquitlam River, Conditions): "also when big the landuse tags are huge... maybe they could collapse into a combined
tage that a user could click to see when bigger like this? idk...". "Crosses Indigenous land" and "Crosses private
land" each take a full-width box under the water's name on every tab.

## Owner
- [x] 2026-12-09 — Which release? → "maybe they should go into 0.12.1", "so maybe just ticket for 0.12.1" (2026-12-09)
- [ ] 2026-12-09 — Which design for the folded tags? Asked by the 0.12.1 fixing chat, pictures first (web, then phone).
- [x] 2026-12-10 — Land tags (Q17, web, branch `proposal/0121-p3`: A fold always with a count / B fold at large text only / C keep both, small words / D fold, name the kinds) → "fold at large text only but also we want to make the hips look better color code them maybe and make them look a little more modern so they dont just blend in". B; the tags get a better, colour-coded, more modern look (round 2).
- [x] 2026-12-10 — Land tag look (Q36, round 2: A tint + bar / B frame + square / C solid colour) → "tint plus bar except make sure the colors match the colors in map? like indigenous being red is crazy". A, with each kind in the same colour the map uses for that land.
- [x] 2026-12-10 — Tag colours (Q41, round 3: look A in the map's own tokens, Indigenous brown `color.indigenous.fill`, private taupe `color.parcel.private`, no access red `color.status.closed`, permit purple `color.status.restricted`) → "Yes, the map's colours (Recommended)". Final: A, in the map's colours.

## Work
Find the tags' component (water page header, shared by every tab). Options to show: at large text (or always when
there are two or more) one tag "Crosses 2 kinds of land ▾" that opens the list; or the tags on one wrapped line at a
capped text size. Pictures for the owner at normal and largest size; build what he picks on both engines. Size: S.

## Built (0.12.1 sweep, lane L3)
the land tags wear the map's own colours (tint + 4 px bar: Indigenous `color.indigenous.fill`, private `color.parcel.private`, no access `color.status.closed`, permit `color.status.restricted`); from text scale 1.15 two or more gentle tags fold into "Crosses 2 kinds of land" (core `accessFold.ts`, `AccessNoticeBlock.tsx`).
