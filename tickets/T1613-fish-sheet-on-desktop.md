# T1613 — The fish sheets (Sources, Identification) sit better on a desktop screen

Status: OPEN — 1.0.1 (owner 2026-12-16, after T1607)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1613 | The fish sheets (Sources, Identification) sit better on a desktop screen | OPEN | — | 3-4 options built and shot (UI lane); the owner picks; then build the pick |

Source: owner, 2026-12-16, looking at the Whitefish Sources sheet on Elbow Creek at 1280 wide (after T1607 made every
sheet a 400 px right panel): "side bar for the fish sources is weird...  i dont like that. can we make it sit better
for desktop?"

## Work
1. Build 3-4 whole options in the real app for the fish sheets on desktop (>= 1280) behind a throwaway switch, shot on
   Elbow Creek whitefish (Sources) and one other fish at 1280 and 1440, with Today. Ideas: a wider panel (about 560 px)
   with the page shifted, not covered; a centred dialog for the fish sheets only; the fish details in the page's own
   centre column with a back link; a two-column panel. One code path (a layout class, AGENTS 26). Phone unchanged.
   The Layers sheet keeps T1607's pick B (right side panel) unless an option says otherwise.
2. The owner picks (AGENTS 34d). Build the pick, drop the switch and the others.

## Acceptance
The pick is built; Sources and Identification read well at 1280 and 1440; phone unchanged; `pnpm -C app check` green.
Depends: T1607. Size: M. Owner: picks the form (pictures). Default: a wider panel (about 560 px), if he does not pick.
