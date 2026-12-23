# mac-website: a small website update, live BEFORE the data build (cloud, updated 2026-12-23 06:20Z; job W in part B of mac-ready.md)
Dawson, 2026-12-22, on the card "Put a small website update live before the big 1.1.0?": "Yes, before the data build".
It is today's live website plus two things: the date switches (T1739, pages change by themselves on January 1) and the fix for closed
lakes that turn blue (T1743, #1231, after Depth; T1745, after Salmon). No data, no phone app, no feeds worker. 1.1.0's website goes over it later.
Branch `fix/T1739-on-v1.0.0` at 5973f79a2 (a build of e89a2db49 is out of date; 94ccb1332 has the same app code). Moved since? Read what is new first. Never merge main into it, never merge it into main.

START IN A MORNING, about half a day. Nothing heavy beside it (rule 18): no data build, release, emulator or other test run. Never build across
midnight. Nobody has built the whole site with the switches yet: drawing may take twice as long. Stop at the first failure and tell Dawson.

## The Mac chat's steps
1. `git fetch origin fix/T1739-on-v1.0.0 && git worktree add --detach ../site-switches 5973f79a2 && git worktree add --detach ../site-live af0b3cbdc`,
   then `pnpm -C app install` in both. `ROOT` below = the main checkout. Look first that `ROOT/data/release/r-b533cb47afd5` is there, and that
   https://canifishthis.ca/site-release.json still says that release and commit af0b3cbdc (it did on 2026-12-23). If not: stop, ask.
2. In ../site-switches the whole app suite: `rtk proxy pnpm -C app typecheck`, then the same with `typecheck:seo`, then with `test`. The cloud ran only the type checks and the
   tests of the website build and the map.
3. In ../site-switches, both halves of the build (Step 7, item 6 of that branch's own docs/runbooks/release-by-hand.md):
   ```
   (cd app/apps/mobile && EXPO_PUBLIC_CONTACT=support@canifishthis.ca EXPO_PUBLIC_APP_ENV=production \
     pnpm exec expo export --clear --platform web --output-dir ../../dist/web-prod --source-maps \
     && node ../../tools/web-shell.mjs ../../dist/web-prod && node ../../tools/sourcemaps.mjs keep-web ../../dist/web-prod)
   scripts/heavy.sh seo-prod 30 -- node app/tools/build-seo.mjs --release-dir "$ROOT/data/release/r-b533cb47afd5" \
     --app app/dist/web-prod --threads 4 --out app/dist/seo-prod \
     --previous "$ROOT/app/dist/seo-snapshots/r-133751c05352.json"
   ```
   Look first that the `--previous` file is there: it is what the live /changes page was compared with. A new worktree has none, and without it
   /changes is not built and its address stops working. Not there: stop, ask. Never take the newest file in that folder (a test release).
   Write down how long it took. In app/dist/seo-prod/budget.json the 95th-percentile page stays under 16 KB gzip.
   Too big (the build fails on it): stop and ask Dawson. The cure is known, 6f98a60455 (smaller pages), left out on purpose: the cloud thread
   "Fix confirmed spots, search and website bugs" adds it to the branch in minutes, and this page then names a new commit. Do not add it yourself.
4. Pages without rules: the command in part A, step 4 of mac-ready.md, in this worktree. It must print nothing.
5. Rehearse: `deploy/prod/site.sh --dry-run`. It uploads nothing and leaves the whole site in app/dist/prod-site.
6. Serve app/dist/prod-site on the Mac and look, with shots for Dawson:
   - a few waters today: the same answers as the live site;
   - clock at January 1, 2027: a lake that closes that day says "Today, Jan 1" and Closed;
   - clock after March 31, 2027: a water hides its answers and shows no wrong one;
   - /changes: the same two waters as the live page, Similkameen River and Canimred Creek (too short is a known bug, not part of this);
   - the map: open Depth, then go back to Rules: a closed lake is red, not blue;
   - the map: pick Salmon, open a closed lake, open its own Map tab: the lake is red, not blue.
7. The way back: do 3 (with the same `--previous`), 4 and 5 again in ../site-live, which is the site that is live now. This old code can make pages without rules:
   if 4 prints any, say which. Read, only: `npx --prefix app wrangler deployments list -c deploy/prod/site.wrangler.toml`,
   and write down the version that is live. Keep both worktrees until 1.1.0's website is live.
8. Tell Dawson his card named two changes and there is a third: "It also fixes closed waters that turn blue on their own Map after you pick
   Salmon." Then, in a few lines, what passed, what failed and what was not run. Then give him the step below, with the full path, and WAIT.

## Dawson's step, ONLY his, in his own terminal
The Mac chat never runs this and never types CONFIRM_PROD, also not after a "yes" or "go on" (A7). It hands him the line:
`cd <full path of ../site-switches> && CONFIRM_PROD=canifishthis.ca deploy/prod/site.sh`

## After he says it is up (the Mac chat)
1. In ../site-switches: `node app/tools/smoke-staging.mjs --production`. It only reads. site-release.json names 5973f79a2.
2. Something wrong: tell him at once. The way back is his step too: the same line in ../site-live.
3. January 1: only look at a few waters that close that day (part F of mac-ready.md). No rebuild.
