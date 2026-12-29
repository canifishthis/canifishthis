# T2142 — Check every stocked lake match and every name variant

Status: OPEN — starts when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2142 | Check every stocked lake match and every name variant | OPEN | — | starts when 1.1.0 is out; findings first, fixes after the owner's yes |

Release: next release
Affects: data

Source: owner 2026-12-29: "Make sure stocked lakes match properly. Make a ticket to look at all matches for similar errors and all name
variants for bad names." When: "We want to do this after 1.1.0 is out" (2026-12-29).

## Why: two names stood on the wrong lake (T2133, PR 1535)
- **McCormick Lake** (Blue River): the name was on lake 329650506; the stocked lake is 329650767, across the river, about 1.3 km east.
- **Scott #1** (Barriere): the name was on lake 329054856, which is Skinny Lake; the stocked lake is 329320973, about 5 km south-east.

Both times `stocking/matches.json` had the right lake and `name_variants.json` the wrong one: those names are older than the lake by lake
review of T200, and no check holds the two files against each other. With McCormick's name
went its survey's depth and clarity.

## What is there (counted on main, 2026-12-29)
- `data/curated/stocking/matches.json`: 2,621 lake codes, 1,968 proven, 20 likely, 633 held (shown nowhere).
- `data/curated/waters/name_variants.json`: 3,734 entries with 7,847 names. By source: 3,360 `stocking`, 3,116 `bathymetry`, 747 `marker`,
  472 `regulation`, 152 others.

## Work
1. **The two files against each other.** For each match, the lakes that carry its name (or one like it: "Scot #1", "McCormack") in
   `name_variants.json`. List each name that stands on another lake than its match, and each lake with names of two different matches.
2. **Each match against its sources**: coordinates (old reports are NAD27), size, watershed, nearby waters, nearest town, survey number,
   GoFishBC's map pin. The pin is made from the lake code, so it is no second proof. Start with rows whose only proof is a name that
   several lakes in B.C. have, then the 20 likely rows.
3. **Every name variant**: on the right lake? A name at all (chart titles for several lakes, bare numbers, descriptions, codes, cut or
   misspelled words)? The same name on two lakes near each other?
4. **What came with a wrong name**: depth and clarity (`bathymetry/lake_surveys.json`), depth charts, book rules bound by name.
5. **Findings only.** Similar ones joined on one card of the findings page, each with its proof and a map where it helps. A fix waits for
   the owner's yes; one that moves a rule also gets a check card with maps before and after and the book's page.

Scripts do the bulk; a person or agent reads only what the scripts flag.

## Where things are
- PR 1535 (T2133): the two lakes and their proof. PR 1534 (T2132): 34 missing lake names, odd names, and a list of chart titles left as they
  are. PR 1536 (T2136, T2137): border lakes' sizes, recreation sites on the wrong water. Read them first: do not report these again.
- Proof of each match: its `proof` line; reports are cited by EcoCat number. How it was found: `T200-files/plan-2026-12-22.md`.
- Shape and release check: `python -m pipeline.stocking.matches --check --release`. No program re-makes the match file.
- Lake shapes, sizes and neighbours need the atlas (the Mac) or the staging release's files.

## Acceptance
- Every shown match and every name variant went through the checks; the ticket gives the counts and names what could not be checked.
- Each error is on the findings page with its proof, or is said to be none.
- A test fails when a name stands on another lake than its proven match, so that this kind cannot come back.

Depends: 1.1.0 is out; PRs 1534 and 1535 merged. Size: L. Owner: yes (his yes to each finding).
