# 0.12.1 UI chat — restart page (started 2026-12-10 evening, MST)

Read AGENTS.md (34c/34d), tickets/T1411-release-0-12-0-mapbox-and-satellite-first.md (0.12.1 paragraph),
tickets/T1493-files/plan.md (owner 12-11 order line; on main once #794 merges), and load the ui-change skill.

## Owner's order (12-11)
"ui can just focus on getting all proposals needed first then in a big sweep it can implement them then we can do a
test internal release for me to look at with the new sped up release for internal? that way it will test that too for
testing."
1. Scope list of open UI tickets for 0.12.1 → owner confirms (scope freeze).
2. Each ticket needing a pick: 2-4 options built in the app, shot from the real screen, web + phone Mapbox; `ui`
   agent lanes; batched question dialogs; answers into each ticket's `## Owner` line the same turn.
3. All picks in → one implementation sweep, 3-4 disjoint lanes.
4. One internal rc (`make rc`) on the sped-up data build from the T1493 step 13 chat. Prod is the owner's.

## Standing rules
- Heavy jobs (emulators, simulators, full suites) only via scripts/heavy.sh; the step 13 chat runs full data builds
  at quiet times: give its heavy slots back when it asks.
- Emulators: n1_pixel_mapbox + n1_iphone_mapbox (reinstall only, never erased); n1_pixel_b port 5584, lock 4.
- Sub-agents: `ui` type, model passed (Opus where an angler answer can change, Sonnet else).

## State
- Step 1: scope list being drawn up (2026-12-10).
