# T1646 — Check again: closed recreation sites look open in the app

Status: OPEN — checked again 2026-12-22, it holds; no fix before the owner decides

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1646 | Check again: closed recreation sites look open in the app | OPEN | — | the owner decides what a closed site shows |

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

## Result of the check (2026-12-22, by a second agent that tried to disprove it)
It holds. The live layer, read again at 09:06 UTC, has closure words on the same 88 sites, with no text changed.
**82 are closed or partly closed**, not 85. One verdict per site: [the list](T1646-files/closed-rec-sites.csv).

| Verdict | Sites | With a launch |
|---|---|---|
| Closed | 47 | 18 |
| Closed for the season | 33 | 16 |
| Partly closed (REC0002, REC0574) | 2 | 0 |
| Unclear (REC0165, REC0532, REC0521) | 3 | 1 |
| Not closed (REC0467, REC0543, REC5576) | 3 | 2 |

- By reason: damage or danger 35, winter 34, access blocked 12, partial 2, not a closure 2, other 3. The danger list above was too
  short, and REC0536 and REC0270 are not danger closures.
- On 19 waters, every public launch the app shows is at a listed site.
- Twin One Creek shows 1 public launch and 15 camp sites. Chehalis Lake shows 4 public launches; two are at closed sites and
  REC0072 there is open. No closed word and no link to the site's page was found (read from code and data, not on screen).
- REC3131 was a wrong example: its closure field does say closed.
- More closure words sit only in other fields, for example REC0127 (gates locked November to April), REC3037 (no vehicles since
  2021), REC2555 (two sites and the day use closed), REC1501 and REC1151 to REC1160 (road or gate closed, in the directions).
- Some texts look old: REC1687, REC1834 and REC1978 still speak of active wildfires in December.
- **Not done:** step 2. The site pages load their words from `api.sitesandtrailsbc.ca`, which is blocked in the cloud. So "closed"
  here means closed in the Province's data layer.

## Check (done, except where the result says so)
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
