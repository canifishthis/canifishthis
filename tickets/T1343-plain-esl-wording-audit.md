# T1343 — Plain, ESL-friendly wording: audit every string in the app

Status: OPEN — audit list made 2026-12-04 (`T1343-files/`); left (Claude): a stricter rewrite pass, then apply the non-rule rows on their own branch for the owner to strike from; rule lines asked one at a time

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1343 | Plain, ESL-friendly wording: audit every string in the app | OPEN | — | stricter rewrite pass; apply non-rule rows on own branch; owner strikes; rule rows as questions |

Source: owner 2026-11-30: "text liek this "No gauge on this water is close enough in size to speak for it." is worded weird. we need to make wording simple and more ESL friendly. dont sound smart. we need to audit entire app for that sort of stuff."
Seen: Conditions card on https://canifishthis.ca/water/hart-lake-fort-st-james.
## Work
1. Collect every user-facing string (web + app). 2. Flag hard ones: idioms, figures of speech ("speak for it"), long words, long sentences. 3. Propose short, plain rewrites as a list for the owner (proposals). 4. Apply the accepted ones; add a writing rule to the app docs.
## Acceptance
Owner-approved list applied; the example line reads plainly (e.g. "No gauge nearby is a good match for this water.").
Depends: none. Size: L. Owner: yes (approve the rewrite list).

Re-filed 2026-11-30: written as T1335 in the 02:45 intake, never committed; that number went to another ticket.

## Owner
- [x] 2026-12-04 — (11:35) how to review the ~270 flagged lines: "option A but your example is still bad" (Claude applies
  every non-rule rewrite on its own branch, the owner strikes from a before/after list; rule lines come one at a time as
  questions). The sample "No nearby gauge is about the same size as this water. We cannot estimate it." is still bad:
  every rewrite gets a stricter pass (one short idea per sentence, the angler's question answered first) before it is
  applied. Release notes: "A: new notes only (Recommended)" (old entries stay as shipped; new ones plain, no "Kind:"
  label). The search and loading jokes stay, made better (T1401 batch 4).

- [x] 2026-12-04 — word questions (strike list sent the same hour): length of river ("reach", then "stretch", then
  "river segment"): "could it use distance instead?" (Claude: yes; the km where it is known, "on this water" where the
  gauge sits on it, no segment counts); "median": "A: the middle level"; "N days in 10": "A: keep today's wording";
  data credits: "use B and the sources are listed in sources" (plain words: "Past/Live river flow and level data").
- [x] 2026-12-04 — rule lines, asked one at a time: the answers are in `T1343-files/rule-answers.md` (asked as they come).
- [x] 2026-12-04 — the fresh strike list (305 rows after the rule picks and the voice, 90 marked changed): "no
  strikes, go ahead with the PR".
- [x] 2026-12-04 — after the independent review, three asked again (`T1343-files/rule-answers.md` "After the review"):
  the decided sheet's order "B: flip the list, keep your words"; repeated label and reason "A: reason only"; "My
  server" "A: 'The server'".
- [x] 2026-12-04 — the review fixes' new lines ("This rule and the limit both apply.", "No other rule replaces this
  rule.", "The rule that lifts it:") and the longer lines on a phone: "these look good i think".
