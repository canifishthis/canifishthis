# T1606: the website copy with the date switches (v1.0.0 plus map fixes)

For part 4 of [plan-1-1-0.md](plan-1-1-0.md): the live website gets the date switches (T1739) and T1743's map fix without 1.1.0.
Owner, December 22, on the card "Put a small website update live before the big 1.1.0?": **"Yes, before the data build"**. The
card told him: nobody has built the whole site with the switches yet, the Mac tests that first, he runs the last command himself,
and the Mac keeps a copy of today's site.

Added after his card: T1745, closed waters blue on their own Map after Salmon is picked, also live now. His word on that fix, December 23:
"Yes, fix it now". His card named two changes, so tell him about the third before he runs the last command.

It holds those three changes and nothing else. It touches no data, no phone and no feeds worker, and the 1.1.0 website later goes over it.
Any day the Mac has a free half day, but not beside the data build or a release (heavy.sh, rule 18). A build made now already covers
every day to March 31.

1. [cloud] DONE: `fix/T1739-on-v1.0.0` at 5973f79a2 holds the switches, #1231 and T1745 (#1238). Type checks pass, and so do the tests of the
   website build and the map. Not run: the rest of the app suite, which is too slow in the cloud. Left out on purpose: his small
   box "Checking for updates" (#1222), which comes with 1.1.0.
   Left out on purpose: 6f98a60455 (smaller pages), it comes with 1.1.0. If step 2 or 3 fails on page size (the limit is 16 KB gzip; the
   largest of 160 sampled pages is 13.1 KB), that commit is the cure: stop and ask, the cloud adds it in a few minutes.
2. [Mac] In a clean worktree of that branch: the whole app suite, then the two builds of Step 7, item 6 as `v1.0.0`'s own
   release-by-hand.md has them, on `r-b533cb47afd5` (look first that this release is still on the Mac). Start in the morning,
   never across midnight: drawing takes up to twice as long with the switches, on a build without T1643's speedups.
   Give the page build `--previous <main checkout>/app/dist/seo-snapshots/r-133751c05352.json`, the release the live /changes page
   compares with. A new worktree has no kept snapshots, so without it /changes is not built and its address stops working. In the
   main checkout the default would pick a newer test release. That page's own fault (2 waters listed of 48) stays for 1.1.0 (T1695).
3. [Mac] The empty-page check (part A, step 4 of `mac-ready.md`) must print nothing. `deploy/prod/site.sh --dry-run`. Serve the
   result locally and open a few waters, one that closes January 1, with the clock set later. With the clock after
   March 31 a water must hide its answers, not show a wrong one.
4. [owner] `CONFIRM_PROD=canifishthis.ca deploy/prod/site.sh` in that worktree. Then Claude runs `smoke-staging.mjs --production`.
5. If it is wrong: deploy the site that is live now again (commit af0b3cbdc, `v1.0.0` plus a phone build number). Keep a copy of
   it built.

The Mac's own page with every command: `mac-website.md` on the `notes` branch.
