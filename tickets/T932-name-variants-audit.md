# T932 — Audit the name variants file (`data/curated/waters/name_variants.json`)

Status: OPEN — due now: audit the stocking-sourced names (about 3,361 variants) beside T200's name review; the rest stays parked (owner 2026-12-04: "Split: due piece in (Recommended)", T1412); was: POSTPONED (deferred with T930, owner 2026-11-20: after the bathymetry map, stocked lakes a

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T932 | Audit name_variants.json: joined multi-lake lines, wrong targets, twins, book-print forms (owner) | OPEN | — | due: audit the stocking-sourced names (about 3,361 variants) beside T200's name review; the rest stays parked |

Source: owner 2026-11-20 00:03 (main chat), verbatim: "Add another ticket alongside the indigenous name one to audit the
name variants." Context: T926 makes search find every entry as the file stands (owner: "use the name variants file as it
stands … less hacky"); this ticket checks what the file itself holds.

## What is there (2026-11-20)
3,708 targets; names by source: stocking 3,361, bathymetry 3,102, marker 749, regulation 465, others. 290 generic numbered
labels ("LAKE #1013", 288 stocking) stay as search-only names (owner, T926). 483 other names carry a digit, including
joined stocking lines that are several lakes in one string ("1. SKOOKUM L.  2. MOWICH L.  3. DEADMANS L.",
"(1) UPPER QUINSAM L.  (2) WOKAS LAKE", "JADE L. & NO.1 & 3").

## Work (read-only report first; every change is a proposal, ask-before-filtering rule)
1. Each name finds the water it names: a joined line on one target names other lakes too (split it, or point each part
   at its own water); a name pointing at the wrong water (compare against the FWA/GNIS name and the stocking coordinate).
2. Duplicates by search key on one target (case/punctuation twins such as "Lake 5565" / "LAKE 5565").
3. One name on several unrelated targets (which one is right, or both).
4. Book-print forms ("CAMPBELL L.", trailing "*") kept or tidied: owner call per class, shown with examples.
5. `display` flags: every displayed variant is a real name with a source.
Output: a report (counts + examples per class) and an owner page of proposed changes; nothing removed or renamed unasked.
Depends: T926 (search reads the file as is). Size: M. Owner: yes (the proposals).

## From T862 (closed 2026-12-04, T1412): the name audit half

The owner, 2026-11-18 ~17:30, verbatim: "tyhe search doesnt show this? (Waters with an official name plus a different
name that search also finds: 1,078 (1,005 lakes, 73 streams). For example, stocking records call Sixteen Mile Lake
"Baker Lake", and Tranquille Lake "Lake #355". ) if searching one the other doesnt come up? this is a future ticket i
think? it will also involve auditing the name vairations especially stocking/bathy maps"

The audit: the stocking and bathymetry names were matched to FWA lakes automatically; check them before search leans on
them (a wrong alias sends an angler to the wrong lake). Start with names that are not the official name's spelling
(~1,050 stocking + bathymetry), multi-lake titles ("CHICKEN RANCH L.  MENZIES L.  KANE VALLEY CHAIN"), numbered lakes
("LAKE #355"), and one alias on two waters. Proposals go to the owner (review app). Counts (r-86d43303bee2): stocking
~770 / bathymetry ~300 / regulation ~110 / angler-info markers ~40.
