# T1343: the owner's answers on rule lines (asked one at a time, 2026-12-04)

Questions from `applied-r.md` `## Questions` (lane R) as whole options. "Built" says the commit that applies it.

| # | line | owner's pick | built |
|---|---|---|---|
| 1 | regs/words.ts CALM_LATER | A: "These rules do not apply today. The map cannot show these places yet. Check where you are." | 81b87f885 |
| 2 | regs/words.ts GEAR / BAIT / LIC "in force today" | A: "applies today" | 81b87f885 |
| 3 | regs/words.ts WHERE_SIGNS | A: "In some spots. Buoys and signs mark these spots. Look for the signs." (no "only") | 81b87f885 |
| 4 | regs/words.ts TIMED_DAYLIGHT | A: "Open in daylight only. Closed from {after} after sunset ({from}) to {before} before sunrise ({to})." | 81b87f885 |
| 5 | regs/words.ts NEVER_KEEP, NO_KEEP_TAIL | A: "You cannot keep these fish at any time of year." | 81b87f885 |
| 6 | regs/words.ts SHORT_HOLD | A: "you may have up to 2 days’ limits at one time" (no claim about home) | 81b87f885 |
| 7 | regs/words.ts MULTI_PER_ANGLER | A: "Each person has one limit each day. Fish you keep from every water that day count toward that limit." | 81b87f885 |
| 8 | regs/words.ts MULTI_TOTAL | asked again after the data check (a water's own limit can be lower or higher than the region's: Duck Lake bass 3 vs Region 4's 0, Kootenay Lake rainbow 10 vs 5): B: "This water uses {scope}’s limit: {total} {group} a day, counted across your whole day in {scope}." | 81b87f885 |
| 9 | regs/words.ts MULTI_SHARE | first "dislike all"; asked again: A: "No more than {share} of the {total} may come {from}." (no row shows it in r-cb33c6f1a341) | 81b87f885 |
| 10 | regs/words.ts MULTI_OWN | "but sometimes a water has a bigger total then the region think region 4 bass" (today's line is false as law); asked again: B: "At any water, do not have more fish with you than that water’s daily limit." (the book's p.9 guideline) | 81b87f885 |
| 11 | regs/words.ts SHEET_SRC_SUB | A: "The rule closest to this water comes first. The order is: this water, rules from downstream waters, a named area, the region, the province." | 81b87f885 |
| 12 | regs/words.ts ROLE / SAYS / LOSES | B: "Not needed because of", "Not used today (because of)", "Replaced by", "Sets the limit" / "Lowers the limit", "Extra limit", "Possession limit" | 81b87f885 |
| 13 | regs/words.ts BAIT.EXCEPTED | A: "allowed · not part of the {elem} ban" | 81b87f885 |
| 14 | regs/words.ts METHODS | A: "not allowed for sport fishing"; "Fly fishing only. Only a fly on the line. No float, sinker or attractor."; ". Not for trout or other game fish." | 81b87f885 |
| 15 | regs/words.ts OUTSIDE_BC | A: "This part of the water is outside B.C. B.C. rules do not apply here." | 81b87f885 |
| 16 | regs/words.ts LIC.NYM_NOTE | "this needs a closer look in future all classified waters should be properly marked. but A is good": A: "The map does not show that part yet. The rule above is only for that part." (follow-up ticket filed) | 81b87f885 |
| 17 | regs/words.ts LIC (classified) | A: "Needed while this is a Classified Water: {period}"; ". Either one is enough"; "Part of this water is also marked “not a Classified Water”. Check where you fish." | 81b87f885 |
| 18 | regs/words.ts LIC exempt lines | A: "You do not need: {docs}."; "You do not need the basic angling licence."; "You do not need to buy anything"; "This angler needs nothing here."; "In {part}, you need {need} {doing}." | 81b87f885 |
| 19 | regs/words.ts EXCEPTION_REGIONAL / TOGETHER | "exception is hard word"; asked again: A: "This water's own limit"; " Together, these closures cover that time:" | 81b87f885 |
| 20 | regs/decidedWords.ts INTRO | "we had a simialr question before that worded this better" (line 11); asked again: A: "The rule closest to this water comes first. This water’s own rules come before the region’s base rules." | 81b87f885 |
| 21 | regs/decidedWords.ts WHY_* / OV_* / MOOT (12 lines) | A: plain, e.g. "A closure sets the answer. A closure wins over any limit that lets you keep fish."; "No rule on this water changes the base rule. The base rule is used." | 81b87f885 |
| 22 | regs/decidedWords.ts labels | A: "Sets the answer", "Limits some fish", "Replaced", "Says the same as {who}’s rule", "Base rules for all of B.C." (plain words first in the other heads) | 81b87f885 |
| 23 | regs/decidedWords.ts TIDAL | A: "This is tidal water. Fisheries and Oceans Canada’s tidal rules apply here. The B.C. rules below do not apply." | 81b87f885 |
| 24 | salmon.ts varies | A: label "Changes along this water"; "The salmon rules change along this water. Tap a stretch on the map to see the rules there." | 81b87f885 |
| 25 | salmon.ts in-part lines | B: keep today's (all four) | — |
| 26 | salmon.ts notes | A: "DFO sets the salmon rules. The B.C. rules above also apply. Follow both." (the rule-book variant the same way) | 81b87f885 |
| 27 | salmon.ts gearSalmonOnly, legend.check | A: "Gear for salmon fishing. Follow the B.C. gear rules below and DFO's conditions."; "DFO has not decided yet, or the app could not read the DFO row" | 81b87f885 |
| 28 | dayPicker.ts afterUntil (and outsideYear the same way) | "it should be effective until march 2027 (EFFECTIVE APRIL 1, 2025 THROUGH MARCH 31, 2027)" (the picker already ends there: the example was wrong); asked again: A: "You cannot choose days after {day}. These regulations end on {day}." | 81b87f885 |
| 29 | access.ts no-access banner | A: "{Some} of {it} is in {names}. That land is closed to the public. The fishing rules below do not give you the right to enter that land." | 81b87f885 |
| 30 | inseasonInbox.ts notOnMapNote | "single developer so is I better across all?"; the voice asked: B: "I" for the developer's own acts, "the app" for the screen: "I have not put this change on the map yet. Read the notice before you fish." | 81b87f885, cf69a6f2c (the voice) |

## The app's voice (owner 2026-12-04, from line 30)
B: "I" for what the developer does (reports, placing notices on the map, checking data, replying); "the app" for what
the screen can or cannot show ("The app cannot show the flow here."). No "we" in app words.

## After the review (owner 2026-12-04, asked again)
- Row 20: the sheet listed B.C. base rules first and this water last, so the picked words were false over it. Asked
  again: "B: flip the list, keep your words" (this water's own rules first, the B.C. base rules last).
- Row 21: the step label and its reason said the same words twice ("Sets the answer. A closure sets the answer. ...").
  "A: reason only" (the reason line starts with why: "A closure wins over any limit that lets you keep fish.").
- Voice: "My server" sat on the Alerts screen beside "Alert me" and "At my location" (the angler). "A: 'The server'".

- Built bf2c0f6b6: the sheet lists this water first, B.C. last (INTRO kept); WHY_CLOSED / RELEASE / OWN / AREA / DOWN
  start with the reason; "My server" → "The server" (Alerts, the report form's retry line); LIFT_OWN "{who} lifts this
  rule here." (a lift can be a size or quota lift, not only a closure).
- New words in bf2c0f6b6 for the owner to strike (same review, same reasons): WHY_ALSO "This rule and the limit both
  apply." (was "It applies as well, alongside the limit."); WHY_MORE "No other rule replaces this rule." (was "It applies
  as well." under "Also applies"); WHERE_LIFTED_BY "The rule that lifts it: " (was "opens it"); a not-yet-mapped part that
  starts with where it is leads its line: "Within 60 m of shore, you need …" (not "In within …").
- Kept: WHY_BASE "No rule on this water changes the base rule. The base rule is used." (row 21's own example); the
  flow rail (flow.ts) still builds from the B.C. base down to its "So:" answer; the website privacy page's "my servers"
  (the developer speaking, not an app screen).
