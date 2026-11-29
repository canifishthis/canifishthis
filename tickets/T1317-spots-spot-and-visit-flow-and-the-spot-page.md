# T1317 — Spots: a spot apart from its visits, and a clearer spot page
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1317 | Spots: a spot apart from its visits, and a clearer spot page | OPEN | — | after 0.10.0: the whole flow as 2 to 4 options with pictures to the owner, then build in parts |

Owner 2026-11-29, Play Internal build 45 (0.10.0), three screenshots; release not named. His words, by part:
- A. Pick the water: "The highlighting of a stream when clicking "pick the water" has 2 issues one is it is barely visible. And 2 it into highlights one section not entire water."
- B. One table: "the spots conditions should have in the weather table also the flow data. This table should also contain the 1 hr before/after and now. It will then be stable to see all dates. But will start by showing the far right with hour before and after and now."
- C. Order: "the gauges behind estimate and the source and notes should be at the bottom always."
- D. Summary: "the what was this water doing part should be a better general summary while being same size. Should be visual with mostly ui and minimal words"
- E. Spot and visit apart: "in the work flow of a new spot it should have the add this visit in the add a spot workflow. So that user adds spot seperate from visits. Right now it is easy to zoom paste then forget to update visit too. Also deacript for a visit is different for content then a spot."
- F. Two ratings: "a visit should have star for how good the day was and a star rating for colour/visibility of the water. Then we could try to predict the clarity from that."
- G. First question: "if a user clicks add a spot it should start by asking if it is a place they already visited here. And they want to record another visit."
- H. Parking: "add where the user parked so they could view the spot to see where they parked for the spot too."
- I. Forecast first: "the next few days prediction should be at the top when you view a spot and it should have the formatting of it change to be more like the forecast format."
Work: 1. reproduce A (the highlight colour on the three themes; why one section, not the water). 2. E to I change what a spot and a visit ARE (a spot: place, its own description, parking point; a visit: day, its own description, two star ratings, photos): the stored shape, the migration of today's spots and the phone-backup format are designed first and shown to the owner as whole options with pictures, with T1315's add flow. 3. B, C, D, I are the spot page: one table, days across and the hour before / now / hour after at the far right where it opens, flow as a row; the two folds last; the summary as a picture with few words, same size; the next days first, drawn like the Conditions forecast row.
Acceptance: per part, set with the owner's pick; no saved spot or visit is lost by the migration (pinned on a real backup file); a visit can be added without touching the spot.
Depends: T1315, T1304 (forecast row), T1318 (what the ratings feed). Size: L. Owner: picks the flow and the page. Default: n/a.
