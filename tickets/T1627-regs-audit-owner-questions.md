# T1627 — Regs audit open questions 1, 2, 3 and 5: the synopsis wording, the app today, the choices

Status: DONE (577baabaa) — the owner answered all four on 2026-12-17; Q1-Q3 keep today's answers (no change), Q5 is built under T1628.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1627 | Regs audit open questions 1, 2, 3 and 5: the synopsis wording, the app today, the choices | DONE | 577baabaa | — (Q5's build is T1628) |

Filed 2026-12-17. Source: `docs/research/regs-audit/SUMMARY.md` "Open questions" 1, 2, 3, 5 (question 4, Hotnarko, is
another lane's). Read only: no data or code was changed, the LLM parser was not run.

Read from the repo copy `data/source/bc_copyright/fishing_synopsis.pdf` ("p." printed page, "l." line of pdfplumber's
page text) and release `r-b533cb47afd5` (`province_store().export_subset()`). ✱ = includes tributaries.

## Q1. Buttle Lake's creeks and the Cameron River (Region 1)

Owner: "Check synopsis and create a breakdown of it so I can make a decision"

The chain, top to bottom: Buttle Lake, Upper Campbell Lake, Strathcona Dam, (Lower) Campbell Lake, John Hart Lake.

Synopsis:
- p.14 (PDF p.16) l.32: "BUTTLE LAKE'S TRIBUTARIES 1-9 Fly fishing only; except Thelwood Creek is closed all year"
- p.14 (PDF p.16) l.33: "(Lower) CAMPBELL LAKE'S TRIBUTARIES 1-6 No Fishing Feb 1-July 15 including Campbell River
  between Strathcona Dam and (Lower) Campbell Lake"
- p.16 (PDF p.18) l.49: "JOHN HART LAKE'S TRIBUTARIES 1-10 No Fishing Apr 15-July 15 (includes channel downstream of
  Ladore Dam)"
- p.15 (PDF p.17) l.57-59: "ELK RIVER (also see Buttle Lake's Tributaries) 1-9 Fly fishing only"
- p.17 (PDF p.19) l.4-8: "LITTLE QUALICUM RIVER 1-6 … No Fishing July 15-Aug 31, No Fishing - All tributaries"
- There is no Cameron Lake row and no Cameron River row in Region 1 (p.13-18).

The app today:
- Buttle Lake's creeks (18 named, e.g. Ralph River, Myra Creek, Wolf River; about 149 km) carry all three rows:
  "Fly fishing only", "No fishing, Feb 1-Jul 15" (Lower Campbell's) and "No fishing, Apr 15-Jul 15" (John Hart's).
  So they are closed Feb 1-Jul 15 and fly only the rest of the year. Thelwood Creek is closed all year.
- Cameron River and its creeks (about 221 km) are closed all year by Little Qualicum's "All tributaries".
- Why: RULINGS T18 (a whole-water tributary rule climbs through its head lake) and T19 (a lake's tributary rule
  climbs through every lake above). His words in T18: "keep earlier rule of closure always winning unless it is
  exempt) this does not include no fishiong all year rulings tho those will yield in that case. only the dated
  closures." The two Campbell closures are dated, so they still close Buttle's creeks. Cameron Lake was one of the
  22 head lakes he accepted in T1053 ("All 22").

Choices:
- A. Keep today. Buttle's creeks: closed Feb 1-Jul 15, fly only Jul 16-Jan 31. Cameron River: closed all year.
- B. Buttle's own row stops the climb. Buttle's creeks: open all year, fly only (Region 1 has no stream closure);
  wild trout release as now. Upper Campbell's creeks stay closed Feb 1-Jul 15. Cameron River unchanged (no row of
  its own). This needs a new general rule ("a lake's own tributaries row stops a lower lake's climb"), and it would
  also reach other lakes with their own tributaries row.

Recommendation: A for both. It is what his T18 and T19 words say: only a printed exception keeps water out, and a
dated closure still closes over a stream's own row. Buttle's row prints only "except Thelwood Creek", and its rule
is gear, not dates. The strongest point for B: the three Campbell rows are printed for three different units (1-9,
1-6, 1-10), so the book may think of Buttle's creeks as their own area. Cameron has no row: T18 closes it either way.

Owner (Q1), 2026-12-17: "A: keep both (Rec.)" ✓ No change: today's answer stands. Closed.

## Q2. Alouette River "upstream of the signs" (Region 2)

Owner: "Upstream of signs is only bounded on one end?"

Synopsis:
- p.22 (PDF p.24) l.8-10: "ALOUETTE RIVER ✱ 2-8 No Fishing upstream of the fishing boundary signs located at
  49° 14.790'N and 122° 32.080'W, near the southern boundary (chain-link fence) of the Alouette River Management
  Society / No Fishing upstream of 216th Street (including North Alouette River), May 1-June 30; no powered boats on
  mainstem"
- p.25 (PDF p.27) l.77: "SOUTH ALOUETTE RIVER 2-8 See Alouette River"

Answer: yes, one end only.
- Bottom end: the signs. The app has them as a curated cut at the printed coordinates, km 18.2 on the river.
- Top end: the book prints none. In the app there is none either: the closure runs by measure up the river's own
  map line to its source (km 49.9). That line runs through Alouette Lake, so it closes the river below the lake
  (signs to lake outlet, 6.6 km) and the river above the lake (8.2 km). The ✱ walk then adds the creeks into the
  lake: Gold Creek 23.6 km, Moyer 9.3, Viking 2.7, Evans 3.6 (into Gold). All closed all year. The May 1-Jun 30
  "216th Street" closure and the boat rule reach the same places.
- For T18 and T19: both say a stretch rule does not go past the lake at its top (T19: "a stretch rule never takes
  its stream above its top cut, or the lake at its top"). The app goes past it only because the rule has no top cut
  and the map draws one line through the lake. So today's answer breaks T18/T19 as written; no ruling asked for it.

Choices:
- A. Keep today: closed from the signs to the river's source, through the lake, with Gold, Moyer, Viking and Evans
  creeks (about 54 km closed all year).
- B. The stretch ends at Alouette Lake (the dam at its outlet): closed 6.6 km, signs to lake. The river above the
  lake and the four creeks get Region 2's rules: open all year, wild trout release in streams. Same top for the
  216th Street closure and the boat rule. The lake is unchanged.
- B2. B as a general rule: every "upstream of X" stops at the first lake on its line, unless its words name the lake
  or above. 43 row rules have this shape (`T1627-files/upstream-through-lakes.md`); each needs a look first.

Recommendation: B for the Alouette now. It is T19's own words, and "South Alouette River - See Alouette River" shows
the row is about the river below the lake. Silent widening is a defect (AGENTS 12). Look at the B2 list before
making it general.

Owner (Q2), 2026-12-17: "A: keep to the source" ✓ Against the recommendation; no change. Closed.

## Q3. Whiteswan Lake's outlet below the falls: which dates (Region 4)

Owner: "Check the synopsis first"

Synopsis:
- p.40 (PDF p.42) l.41-43: "WHITESWAN LAKE'S INLET & OUTLET STREAMS 4-24 No Fishing EXCEPT the outlet stream
  downstream of the falls 2.4 km downstream of Whiteswan Lake, No Fishing Aug 1-Mar 31, rainbow trout daily quota = 5
  (catch and release all other species) when open"
- p.34 (PDF p.36) l.5-6, Region 4's regional rules: "No Fishing: in any stream in Region 4 from Apr 1-June 14 (see
  tables for additional closed times or exceptions)"
- Where the book lifts that closure it says so: p.37 (PDF p.39) l.41 "KITCHENER (Meadow) CREEK 4-6 EXEMPT from Apr
  1-June 14 closure"; p.35 (PDF p.37) l.62, Columbia River: "EXEMPT from … the regional Apr 1-June 14 closure".
  The Whiteswan row has no such words.

The app today: the outlet below the falls (0.6 km on the map) is closed Aug 1-Mar 31 (the row) and Apr 1-Jun 14 (the
region). Open Jun 15-Jul 31 only: rainbow trout 5 a day, release all other fish. This is RULINGS L1 (strict lift):
a row beats a zone closure only by a printed exemption, or a dated release, opening or quota inside it.

Choices:
- A. Keep today: open Jun 15-Jul 31 (about 7 weeks).
- B. Open Apr 1-Jul 31: read "No Fishing Aug 1-Mar 31 … when open" as an opening. This is an exception to L1.

Recommendation: A. The book prints "EXEMPT from Apr 1-June 14 closure" where it means that, and this row does not.
"When open" reads fine as Jun 15-Jul 31. B would break L1 for one row and could let anglers fish in a closed time.

Owner (Q3), 2026-12-17: "A: keep Jun 15–Jul 31 (Rec.)" ✓ No change. Closed.

## Q5. Shannon Lake's netted-off part: bass and perch (Region 8)

Owner: "Check the synopsis first"

Synopsis:
- p.71 (PDF p.77) l.5: "SHANNON LAKE 8-11 Bass daily quota = 8, yellow perch daily quota = 20"
- p.71 (PDF p.77) l.6-8: "SHANNON LAKE (netted off portion on the south end of the lake) 8-11 Trout daily quota = 1
  Youth/Disabled Accompanied Water May 1-Jun 15 (see page 4)"
- p.68 (PDF p.74) l.34-35 and l.49-50, Region 8: "Bass: 0 quota, CLOSED TO FISHING (see tables for exceptions)";
  "Yellow perch: 0 quota, CLOSED TO FISHING (see tables for exceptions)"
- The book names no "main body" or "except the netted portion" (Kootenay Lake, for example, has a "Main Body" row).

The app today: the lake is cut into two pieces. "SHANNON LAKE" is linked to "Shannon Lake — proper" only
(`book_name_links.json`, wbk -23): bass 8, perch 20 there. The netted-off piece (wbk -15) has trout 1 and the youth
rule, and bass and perch are closed (the region's rule).

Choices:
- A. Keep today: in the netted part, bass and yellow perch closed.
- B. "SHANNON LAKE" covers the whole lake, both pieces. In the netted part: bass 8 and perch 20 a day, plus its own
  trout 1 and the youth/disabled rule May 1-Jun 15. A curated link change (add wbk -15), no code.

Recommendation: B. The row's name is the whole lake, and the second row calls its water a "portion … of the lake",
so it adds rules to a part; it prints nothing against bass or perch. Today the app closes two fish there that the
book's lake row opens.

Owner (Q5), 2026-12-17: "B: lake limits hold (Rec.)" ✓ Built under T1628 (a curated link change).

## Acceptance
Each Owner line holds his pick; each pick is built or ruled (RULINGS) under its own ticket; the ticket guard passes.
Depends: none. Size: S (this page); the builds are their own tickets. Model: Opus.
