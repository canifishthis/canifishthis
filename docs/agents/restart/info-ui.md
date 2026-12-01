# Restart: the Info UI chat (T1332 stage C)

The Info tab is built. Every look and word below is the owner's pick, in his words in `tickets/T1332-*.md` ## Owner: never
re-ask one. Words are written for an English-as-a-second-language reader and for bad eyes (short plain sentences, no
idioms, no small type).

## Where it is (2026-11-30, late)
- Branch `feat/T1332-info-ui`, worktree `~/dev/personal/wt-T1332-ui`, code complete and committed, merged with origin/main,
  NOT pushed (the previous push failed). The main checkout has another chat's uncommitted T219 ticket edit: never touch it.
- Built: answer tiles, Fish seen, the runs table (F5), More about; the river map card (reach line, numbered marks, "Along
  the river" as a small table, "Open on the Info map"); access marks on the lake map (an uncharted lake with access points
  gets the map); clusters wear letters only and a tap zooms to the split; every Info map is held to its water
  (`MapProps.lockTo` = core `infoMapLock`, the fitted view at 800 px, doubled, zoom floor one under the fit).
- Two independent Opus reviews: every finding fixed. One note for the PR body: `pipeline/atlas/water_facts/access.py`
  refuses the build if Rec Sites ever lists one launch twice at one spot (loud, not wrong data; today's data passes).
- Last full `pnpm check` passed before the reviews; since then typecheck, check:fast and the touched suites (2,338 core,
  card and map tests) pass after each change.
- Pictures (web, Map ground): claude.ai/artifact/JDQPoL1s52532ofanigXuM v2. They predate the river card's new words.

## A local release with water facts, for pictures
`data/generated/t1332-scratch-release/` in this worktree (git-ignored): `release/` (its own LATEST: the main
checkout's local release plus a packed `water-facts` with `access_points` and the one true core `items_digest` row: owner
pick "C: web pictures now, device later"), `facts/` (the sidecar), and the pictures page's HTML. To show it:
- Tile server, from the MAIN checkout's app (it reads main's tiles):
  `cd ~/dev/personal/BC-freshwater-fishing-regulations/app && RELEASE_ROOT=~/dev/personal/wt-T1332-ui/data/generated/t1332-scratch-release/release node tools/serve-tiles.mjs` (:39217).
- Web app from the worktree: `cd ~/dev/personal/wt-T1332-ui/app && pnpm dev:web` (:39218). Not `CI=1` (it stops file watching).
- Open `http://localhost:39218/?regs=<item>&view=info`. Waters: Brewster Lake `wbk:329069970` (uncharted, access),
  Chehalis Lake `wbk:329177885` (charted), François Lake `wbk:329148307` (long east-west), Englishman River
  `gnis:17355`, Cowichan River `gnis:12227`.
- The dev server does not serve the web fonts: answer `/assets/fonts/*.woff2` from `app/tools/seo/fonts/<Face>.woff2` with
  a Playwright route. Set the layer choice's ground to `ground.map` (localStorage `canifishthis.layers.v1`).
- Kill only the PIDs you start.

## Left, in order
1. Pictures of EVERY part of the Info page (owner: "pictures should show run timing stuff too want to see all parts of a
   page for info"), at phone width, light and dark: tiles, the river card (new small-table words), Fish seen, the runs
   table with a fish open, More about, About this water, the lake map. The runs table needs a run-timing feed on this
   atlas (`section_handles` dbccce488654ae27): the local one (`data/generated/runtiming`, built 11-04 on 822db448…) reads
   "out of date". Make one into the scratch folder (never the shared `data/generated/runtiming`), or say plainly it cannot be
   shown yet. Update the pictures artifact (same URL) and send the owner one question with it (AskUserQuestion).
2. `scripts/before_pr.sh --title "feat(T1332): the Info tab: answer tiles, fish, runs table, river map cards, access marks"`.
   QUEUED 2026-11-30 17:05 from the old chat (owner: ahead of the saved-spots gate); its end line is in
   `data/generated/t1332-scratch-release/before_pr.log`. Read it; rerun only after a change of substance.
3. Push, the PR (body: what shipped, the owner picks, the access.py note, the phone checks owed), `gh pr merge --merge --auto`.
4. After the merge: the T1332 row and STATUS; delete this page; remove `wt-T1332-map` and `wt-T1332-access` once they hold no
   unmerged work (they contain `.venv` and other symlinks: remove the worktree, never what a link points to).
5. Write the brief for the NEW 0.11.0 staging-release chat (owner "A: one release, both"): water facts + T1296 depth data in
   ONE staging release, after this PR, #463 (waits on the owner's OK of the new depth bands) and T1333's water-facts input
   pins. From the bathy chat: rebuild the placed depth set (`pipeline.bathymetry.placed_contours`, depth_bands VERSION bumped)
   and the tiles (depth from z8); `feat/T1296-depth-z8` ships only with or after z8 tiles; #462's chart names need an atlas
   promote. Staging only, no CONFIRM_PROD. It messages the live chats before LATEST moves.
6. Owed on a phone after that release: large text, the runs table with a fish open, native clustering and the dashed reach
   line, the phone's lock (it holds the camera's centre, plus the zoom floor) and the cluster tap.

## Licences (sent to the data reformat chat, T1333)
- `access_points` is ODbL only where `source=osm`, `rec` rows OGL-BC; the `data/LICENSE-ODbL.md` rewording and credits are T1333's.

## Rules
- No parser, no marks.jsonl, no push to main. Heavy jobs only through heavy.sh, at most two on the machine.
- Commit with `git commit -- <paths>`, after check-tickets. `rtk proxy` for any green you report. Workers: Opus or Sonnet.
