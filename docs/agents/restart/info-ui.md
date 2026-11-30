# Restart: the Info UI chat (T1332 stage C)

Builds the Info tab from the picked looks. Every look is picked, so never re-ask one. The picks in the owner's words:
`tickets/T1332-*.md` ## Owner. The pictures: https://claude.ai/artifact/8Vrkx2TS9BSnKWAMCAM28S (Artifact read). The brief:
`data/generated/research/T1332/STAGE-C-BUILD.md`, in the main checkout, git-ignored.

## Where it is (2026-11-30, evening)
- Branch `feat/T1332-info-ui`, worktree `~/dev/personal/wt-T1332-ui`. It has unpushed commits. The main checkout has another
  chat's uncommitted ticket edit: never touch it.
- All lanes are merged:
  - C, core words and models: 2f33f5faf.
  - U-card, tiles, fish, F5 runs, More, season tokens: 8ec9583c5, 72f5e2f76.
  - U-map, StreamMapCard, reach line, marks, clustered access on DepthMap: merge 5b15d7fae.
  - D, `access_points` in water-facts: merge cd2082ab8, which brought in #473.
  - The size gate is 250,000 B, owner's pick: 5e7894584.
- The full check has not run since the merges. U-map alone passed `pnpm check`.
- T1301 C closes with this PR ("Yes, F5 closes C").

## Left, in order
1. Wire `StreamMapCard` at the `T1332 U-map` comment in `WaterInfo` (`WaterViews.tsx`):
   - Use `useStreamMap({ store, lines: useReleaseLines(loader), ord: store.itemOrd(item), facts, lakeName })`, and render
     only when the hook is ready and the value is non-null.
   - `lakeName(ord)` has no source yet: write a stable lookup, with a test.
   - `onOpen`: in `WaterModeHost`, a stream should go through `chooseInfo("runs")` and then `onShowBox(box)`, not Depth.
2. Feed the real access points into DepthMap's `access` prop:
   - Make core `AccessPoint` the generated `AccessPointsRow`; they are the same fields.
   - Use `lakeGetsPinnedMap({ charted, access })` so uncharted lakes with access also get the map (M2).
   - Brewster really has 3 launches and 5 camp points (40 sites), not the 2 campgrounds the looks showed.
3. Run `rtk proxy pnpm check` once.
4. Emulator pictures, through `scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh ...`:
   - Shoot: a charted lake, Brewster's marks, Englishman, Cowichan, F5 with a fish open, dark mode, large text.
   - Check by eye: dark-mode early vs early-summer blues; the day line over the season colours; native clustering and the
     dashed reach line, never yet seen on a device.
   - The access marks need a local release whose water-facts has `access_points`.
5. Ask one AskUserQuestion, with the images, and list the new words, all proposals:
   - `INFO_CARD_WORDS`: "deepest charted line", "warmest N °C", "dock too", "Trail or boat", "Campground", "salmon and
     steelhead", "salmon cannot get up", "X (Y not modelled)", "Lower part", "Runs through a lake", "Rapids", "all year",
     "The line marks …".
   - `INFO_MAP_WORDS`: "Open on the Info map" and the others.
   - Changes from the mocks: average depth "25 m"; Secchi with feet; a violet reach line (every blue clashed with the
     water); touching number badges merge ("4–5").
6. An independent review by a fresh Opus agent, given the diff, not our conclusions.
7. Run `scripts/before_pr.sh --title`. For the docs budget, the owner said "You run it". Then the PR and
   `gh pr merge --merge --auto`. After the merge:
   - Update the T1332 row and STATUS, and delete this page.
   - Remove `wt-T1332-map` and `wt-T1332-access` once they hold no unmerged work. They contain `.venv` and other symlinks:
     remove the worktree, never what a link points to.

## Licences (sent to the data reformat chat, T1333)
- `access_points` is ODbL only where `source=osm`; `rec` rows are OGL-BC (`licence_by_source`).
- Lane D added that row to `data/LICENSE-ODbL.md`. Rewording the row above it and the `licences.ts` credits are T1333's
  3a/3b.

## Rules
- No parser, no marks.jsonl, no push to main.
- Heavy jobs only through heavy.sh. Kill only your own processes.
- Commit with `git commit -- <paths>`, after check-tickets. Use `rtk proxy` for any green you report.
- Workers run on Opus or Sonnet.
