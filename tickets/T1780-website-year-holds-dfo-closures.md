# T1780 — The website's year and search text hold DFO's closures to all fishing

Status: IN PROGRESS — the pull request below, after PR 1164

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1780 | The website's year and search text hold DFO's closures to all fishing | IN PROGRESS | — | the pull request, then the next website build; the owner's look at the search text's words |

Release: next release
Affects: web app

Source: the bug hunt of 2026-12-22 (r7-overlay-1). Owner 2026-12-22, yes, verbatim: "We need to look into the dfo closing a river thing too. I
think it means only for salmon unless they say fin fish. The little blurb for search should say a line for games fish and a line for
salmon maybe? Hard since salmon change "

## What was wrong
The search text of 13 Taku and Stikine creeks said "Open Jul 1–Nov 30". DFO closes them to all fishing ("Finfish closure") until
August 31. The website built its year from the rule book alone.

## What changes
- DFO's finfish closures are laid over the page's year by the app's own step (`closeForFinfish`). The 13 creeks say "Open Sep 1–Nov 30".
- Only a closure DFO words for finfish counts. A salmon-only closure changes nothing, as he says.
- Counted on the staging release (19,777 waters): 16 change. The 13 creeks' text, and the year bar of the Stamp, Tahltan and Nitinat.

## Owner
- [ ] 2026-12-22 — A line for game fish and a line for salmon in the search text? The text has at most 155 characters and is as old
  as the last website build, and salmon rules change in between. Goes to the findings page with choices. Default: unchanged.

## Mac
- [ ] After the next website build: the page source of Beatty Creek says "Open Sep 1–Nov 30".
