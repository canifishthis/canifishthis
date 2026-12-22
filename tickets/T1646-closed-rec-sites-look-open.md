# T1646 — Check again: closed recreation sites look open in the app

Status: OPEN — check again first; no fix before the owner has seen the check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1646 | Check again: closed recreation sites look open in the app | OPEN | — | check the list on the Rec Sites website, then ask the owner what to show |

Release: future
Affects: data, both apps

Source: accuracy audit of launches, depth charts and obstacles, 2026-12-22, on staging release r-82fc4a03690c (report:
https://claude.ai/artifact/XmXM15m1UDwWGhmraoiAr4). Owner, 2026-12-22, verbatim: "these should at least become tickets to check
again. like reserves might be wrong."

## What the audit found (not confirmed by a second source yet)
The Rec Sites data has a closure field, `CLOSURE_DESCRIPTION`. We download it and no code reads it. 88 of the 1,010 sites
shown have text there and 37 of them have a launch. All 88 are in [the list](T1646-files/closed-rec-sites.csv).
- Three are not closures: REC0467 (only "."), REC0543 (open, algae warning), REC5576 (part of the site, for two weeks).
- A little under half of the rest are normal winter closures.
- Danger words: REC0218 Twin One Creek (landslide hazard), REC0074 Hale Creek, REC6784 Upper Lillooet, REC0221 Strawberry
  Point, REC0071 and REC0254 Chehalis Lake, REC1718 Lily Lake, REC0536 Parrott Lake, REC0270 San Juan (decommissioned).
- Some closure words sit only in `PROJECT_DESCRIPTION` (seen on REC3131 Clayoquot Arm Beach). Not counted.

## Check
1. Fetch the layer again and compare: which sites are still closed? The closures change with the season.
2. Compare the danger list with each site's page on www.sitesandtrailsbc.ca.
3. Sort the texts: winter, damage or danger, access blocked, not a closure.
4. Look at what the app shows on Twin One Creek and Chehalis Lake.

## Acceptance
A checked list with one verdict per site, shown to the owner. Any fix (drop the site, or say "closed") is his choice.

Depends: —. Size: S. Owner: yes (what to show for a closed site). Default: nothing changes until he answers.

## Owner
- [x] 2026-12-22 — The app counts a public launch at Coquitlam Lake and at Sooke Lake, inside closed watershed land. Change it?
  Answer (thread, 2026-12-22, verbatim): "the boat launch on closed watershed si fine it is what it is." They stay; no ticket.
