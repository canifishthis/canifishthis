# T1343 audit list, page 1 of 3 (2026-12-04, read-only audit of feat/ui-sweep; rewrites are proposals)

# T1343 words audit (read-only; worktree wt-ui-sweep, branch feat/ui-sweep, HEAD fffb79383)

Row format: `file:line | today | proposed | why | REGS?`
Paths are under `app/packages/`. Line numbers are the first line of the string. `{x}` marks a slot that stays as is.
`REGS` = the string states a rule, date, limit, open/closed or a fish: keep every fact. `REGS?` = the plainer wording might
change what the rule means: the rewrite is a question for the owner.

How this was done: a script pulled every quoted string with 3 or more words from non-test `core/src`, `ui-native/src`, `ui/src`
(3,103 candidates). I read about 1,500 of them in full (all of Conditions, gauges, Runs, Facts, Search, Spots, Add spot, More,
notices, install, updates, alerts, help, and the Rules words). About 600 candidates were dev errors, parse errors, cache keys,
code comments or ids and were skipped. `changelog.ts` (149 strings) was sampled only.

## Top 20 worst

1. core/src/conditions.ts:352 | No gauge on this water is close enough in size to speak for it. | No nearby gauge is about the same size as this water. We cannot estimate it. | owner's own example; "speak for" is a figure of speech | no
2. core/src/conditions.ts:341 | No gauge sits exactly here, so the reading is carried from the nearest ones. A gauge counts for more when it drains a piece of country the same size as this one, when it sits upstream, and when it has a long record. The percentage beside each is how much of the answer above came from it. | There is no gauge at this spot. The estimate uses nearby gauges. A gauge counts more if its river is about the same size, if it is upstream, and if it has many years of data. The % beside each gauge shows how much of the estimate comes from it. | "sits", "drains a piece of country", "carried from", 4 ideas in 1 sentence | no
3. core/src/conditions.ts:793 | This water is controlled by a dam. The reading is real, but it follows a release schedule as much as the weather — a low river here can mean the gate is shut rather than that the country is dry. | A dam controls this water. The reading is real. But dam releases change it as much as weather does. A low river can mean the dam gate is shut. It does not always mean dry weather. | "country", dash, "release schedule", 2 ideas | no
4. core/src/conditions.ts:876 | These gauges disagree by {n} points. That is a catchment doing more than one thing, and the range above is the honest answer rather than their average. | These gauges differ by {n} points. Different parts of this river basin act differently. The range above shows this. It is not an average. | "catchment doing more than one thing", "honest answer" | no
5. core/src/conditions.ts:357 | The only gauges within reach are on regulated water, where a reading describes a release schedule rather than rainfall. | The only gauges nearby are below a dam. Their numbers follow dam releases, not rain. | "within reach", "regulated water", "describes" | no
6. core/src/conditions.ts:359 | The gauges that can speak for this spot disagree too much to tell a low river from a high one. | The nearby gauges give very different answers. We cannot say if the river is low or high. | "speak for" again | no
7. core/src/conditions.ts:355 | None of the gauges that speak for this spot has a reading today that can be ranked against its record. | No nearby gauge has a reading today that we can compare with past years. | "speak for", "ranked against its record" | no
8. core/src/trace.ts:375 | No station drains enough of this water to speak for it. One that did not would still give you a number, and the number would be wrong. | No gauge covers enough of this water to be used. A gauge that does not would still give a number, but the number would be wrong. | "speak for", "drains enough" | no
9. core/src/conditions.ts:800 | One of these gauges is tidal: its level rises and falls with the tide and with water backed up from downstream, not only with what this river carries. (same text at gaugePage.ts:113) | One of these gauges is near the sea. Its level goes up and down with the tide. It does not only show the river. | "backed up", "carries", colon | no
10. core/src/conditions.ts:833 | One of these gauges measures a diversion: it stands on a canal that takes water out of the river at an intake, so it reads what the canal takes, not everything the river carries. (same at gaugePage.ts:115) | One of these gauges is on a canal. The canal takes water from the river. The gauge shows the water in the canal, not all of the river. | "diversion", "intake", "stands", "reads" | no
11. core/src/conditions.ts:815 | One of these gauges sits where a lake backs up into the river: its level rises and falls with the lake as well as with what this river carries. (same at gaugePage.ts:114) | One of these gauges is where a lake meets the river. Its level follows the lake as well as the river. | "sits", "backs up" | no
12. core/src/layers.ts:144 and footPickers.ts:18 | How high the water stands, from level gauges only | How high the water is. Level gauges only. | "stands" (owner named it); two ideas | no
13. core/src/search.ts:273-280 | Cast for a lake or river / Reel in a river or town / Hook a lake by its name / Net a lake near a town | Search for a lake or river (use one plain line; drop the fishing puns) | idioms that a non-native reader may not decode | no
14. core/src/install.ts:90-94 | Reeling in the new regulations… / Netting the latest regulations… / Landing the new regulations… / Tying on the new regulations… / Casting the new regulations into place… | Getting the new regulations… | five fishing idioms for one action | no
15. core/src/install.ts:262-271 | Untangling the leader… / Checking the tackle box… / Waiting for the bite… of data / Tying a better knot… / Patience is half of fishing… / Waders on, almost there… | Loading… / Almost done… (QUESTION: owner may want to keep the charm; "leader", "waders", "tackle" are not common English) | idioms, gear words | no
16. core/src/screenFault.ts:10-26 | {Screen} hit a problem and could not be drawn. | Something went wrong. {Screen} could not be shown. | "hit a problem", "drawn" | no
17. core/src/conditions.ts:785 | Most of this rests on a gauge with only {n} years of record. That is few enough that "normal for this week" is itself a rough idea, which is part of why the range above is wide. | Most of this comes from a gauge with only {n} years of data. With so few years, "normal for this week" is only a rough guess. This is one reason the range above is wide. | "rests on", "record" | no
18. core/src/regs/decidedWords.ts:48,49,50,52,63-72 | A closure decides it: a closure beats any limit that would let you keep fish. / {who} replaces it: a water's own rule beats the region's. | A closure wins over any limit that lets you keep fish. / {who} is used instead: a water's own rule is stronger than the region's. | "beats" and "decides it" are figures of speech, used 12 times | REGS (the order of rules must stay the same)
19. core/src/regs/words.ts:241 | The more specific rule speaks first: this water, then from downstream, a named area, the region, then the province. | Use the most specific rule first: this water, then rules from downstream, then a named area, then the region, then the province. | "speaks first" | REGS
20. core/src/infoWords.ts:42,45 | Salmon go up / Steelhead go up | Salmon can swim up to (tile label; QUESTION: check the tile width) | "go up" is vague, idiom | no

## Rules (regs/words.ts, decidedWords.ts, salmon.ts, method.ts, caveats)

core/src/regs/words.ts:118 | Not in force today. The map can't draw these places yet, so check where you are. | Not active today. The map cannot show these places yet, so check where you are. | "in force", "draw" | REGS
core/src/regs/words.ts:335 | · in force today | · applies today | "in force" | REGS
core/src/regs/words.ts:365 | · in force today | · applies today | same | REGS
core/src/regs/words.ts:125 | The map can't draw that part yet, so this page shows the rest of the {noun}. | The map cannot show that part yet. This page shows the rest of the {noun}. | "draw" | no
core/src/regs/words.ts:126 | Where: some spots, marked by buoys and signs. Look for signs. | These are some spots. Buoys and signs mark them. Look for the signs. | "Kind: text" label | REGS
core/src/regs/words.ts:141 | Daylight only: closed from {after} after sunset ({at.from}) to {before} before sunrise | Daylight only. Closed from {after} after sunset ({at.from}) to {before} before sunrise. | label colon; keep the times | REGS
core/src/regs/words.ts:155 | No keeping at any time of year. | You can never keep them. (or: You cannot keep them at any time of year.) | compressed | REGS
core/src/regs/words.ts:187 | hold up to 2 days' limits | you may have up to 2 days' limits at once | "hold" | REGS?
core/src/regs/words.ts:205 | Quotas are per angler per day, across every water you fish. | Limits are for each person for each day. They count all the waters you fish together. | "quotas", "across" | REGS?
core/src/regs/words.ts:207 | {scope}'s {total} a day caps all the {group} you keep in {scope} today, whatever the water. | You may keep only {total} {group} a day in {scope}, on all waters together. | "caps", "whatever the water" | REGS?
core/src/regs/words.ts:209 | The {share} {from} and any share from {other} are parts of that {total}, not additions to it. | The {share} and any share from {other} are parts of the {total}. They do not add to it. | passive, jargon "additions" | REGS?
core/src/regs/words.ts:210 | A water's own rule can sit outside a share, but never outside the region's total. | A water's own rule can be separate from a share. It is never more than the region's total. | "sit outside" | REGS?
core/src/regs/words.ts:221 | Examples of how to interpret regulations | How to read the regulations | "interpret" | no
core/src/regs/words.ts:221 and model.ts:216,228 | Exception to regional quota | Exception to the region's limit | "quota" | REGS?
core/src/regs/words.ts:298-301 | Falls away with / Doesn't matter today because of / Says the same as / Sets the number / Lowers the number | Does not apply when / Not used today because of / Is the same as / Sets the limit / Gives a lower limit | idiom "falls away"; "the number" is vague | REGS
core/src/regs/words.ts:314-318 | Lower daily limit / Same as another rule / Not needed here / Doesn't matter today | Lower daily limit / Same as another rule / Does not apply here / Not used today | "not needed", "doesn't matter" are vague | REGS
core/src/regs/words.ts:370 | allowed · the {elem} ban excepts it | allowed · the {elem} ban does not cover it | "excepts" | REGS
core/src/regs/words.ts:405 | not a lawful way to sport fish | not allowed for sport fishing | "lawful" | REGS
core/src/regs/words.ts:396-397 | {n} rules that apply everywhere — not for trout or other game fish | {n} rules for everywhere. They are not for trout or other game fish. | dash | REGS
core/src/regs/words.ts:512-514 | Needed while it's classified: {period} / Only if you {act} / at any other time only if you {act}. Either one does | Needed while it is a classified water: {period} / Only if you {act} / At other times, only if you {act}. Either one is enough. | compressed | REGS
core/src/regs/words.ts:528 | Check: part of this water is also marked "not a Classified Water". | Check this. Part of this water is also marked "not a Classified Water". | "Kind: text" label | REGS
core/src/regs/words.ts:536 | You're exempt from: {docs}. | You do not need: {docs}. | "exempt" | REGS
core/src/regs/words.ts:566 | Nothing to buy: you're exempt | You do not need to buy anything. | "exempt", label | REGS
core/src/regs/words.ts:561 | {part}: you need {need} {doing}. | In {part} you need {need} {doing}. | label | REGS
core/src/regs/words.ts:563 | Nothing is required of this angler here. | You do not need anything here. | passive, formal | REGS
core/src/regs/decidedWords.ts:20 | Rules stack in layers: the region's base rules first, then this water's own rules, then any exceptions. A later layer can change an earlier one. | Rules come in layers. First the region's base rules. Then this water's own rules. Then any exceptions. A later layer can change an earlier one. | "stack"; colon list | REGS
core/src/regs/decidedWords.ts:73 | {who} already decides these fish today. | {who} already sets the rule for these fish today. | "decides" | REGS
core/src/regs/decidedWords.ts:121 | Restates {who}'s rule | Says the same as {who}'s rule | "restates" | REGS
core/src/regs/decidedWords.ts:26-34 | All of B.C.: the province's base rules / {name}: the region's base rules / Exceptions: federal law | Base rules for all of B.C. / Base rules for {name} / Exceptions: federal law (the "Kind: name" label order: put the plain phrase first) | "Kind: name" labels | REGS
core/src/salmon.ts:663,667,669,680 | DFO opens salmon in a part of this water the map can't draw yet: check DFO for where. Everywhere else, follow this page. | DFO opens salmon in one part of this water. The map cannot show that part yet. Check DFO to see where. Everywhere else, follow this page. | colon, "draw", 2 ideas | REGS
core/src/salmon.ts:734 | DFO changed a row here that the app could not read, so its earlier answer is shown. Check DFO's page. | DFO changed a line here and the app could not read it. We show the older answer. Check DFO's page. | passive, "row" | REGS
core/src/salmon.ts:732 | DFO lists {n} places in Region {r} that this app's data does not hold yet. | DFO lists {n} places in Region {r} that are not in this app yet. | "hold" | REGS
core/src/salmon.ts:742 | DFO's rows behind these answers | DFO lines used for these answers | "behind" | no
core/src/salmon.ts:776 | To be determined by DFO, or a DFO row the app could not read | DFO has not decided yet, or the app could not read the DFO line | compressed | REGS
core/src/salmon.ts:822 | Gear for salmon fishing: the B.C. gear rules below, and DFO's conditions | Gear for salmon fishing. Use the B.C. gear rules below and DFO's conditions. | label | REGS
core/src/salmon.ts:655 | Varies along this water | Different along this water | "varies" | REGS
core/src/salmon.ts:712 | Where the Rule book closes a water to all fishing, salmon are closed there too (Rule book p.77). Elsewhere salmon are set by DFO, not the provincial regulations above. Both apply. | If the Rule book closes a water to all fishing, salmon are closed there too (p.77). On other waters DFO sets the salmon rules, not the provincial regulations above. Both apply. | "set by" passive, long | REGS
core/src/salmon.ts:720 | DFO closes this water to all fishing today (a finfish closure), trout and other fish included | keep "finfish closure" (DFO term, quoted) | verbatim DFO term; the rest is plain | REGS
core/src/salmon.ts:675-680 | "To be determined" | leave | quoted from DFO | verbatim, skipped
core/src/regs/words.ts:79 | Together these closures cover it: | These closures together cover it: | minor | REGS

