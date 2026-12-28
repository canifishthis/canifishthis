# T1493 — Website-only releases (from T1165; the plan, not built)

Owner 2026-12-21, verbatim: "should we make it so we could deploy website only changes like if we only change website
items it could bump version and deploy to website but wont prompt use making a deploy to apps until a version that
effects them is made? thoughts?" Then the card "Choose what a website update may ship between app releases": he picked
"Website-only changes" ("Built after 1.1.0 ships. You tap to approve each live deploy, so rule A7 gets a line for that.
Changes that clash wait for the next app release."). Not picked: "Everything on main", "Leave it as it is".
Earlier (T1165, 2026-11-25): "Automatic for web-only changes"; the tap comes first, automatic once it has worked.
The plan for reading: https://claude.ai/artifact/M6LiyksH8Sh9rVzQM8ofGx

**Starts when** 1.1.0 is live and one staging SITE deploy from GitHub has worked (its site job has never run there).

## Design

1. **Website-only** (`pipeline/release_version.py`): a commit whose shipped paths are all website files, or whose every
   ticket says `Affects: web app` at that commit. Never one that changes a phone-only file or `app.json`. File names
   alone found 2 of 146 merged app changes since v0.11.0. Such a commit no longer bumps the app version.
2. **`release --cut --web`**: a branch from the LIVE site's commit (`/site-release.json`) plus the waiting website-only
   commits of main, oldest first. A clash stops and names the commit, which waits for the next full release. Never main
   itself: it holds unshipped app work. Measured: 8 such changes picked in order onto v1.0.0, 4 fit, 4 clashed in shipped code.
3. **Version**: `expo.version` stays; a separate website counter, starting again at each app version. Never
   `1.1.0-web.2`: semver puts it below 1.1.0, so `releaseAllowed` refuses data that needs 1.1.0 (run 2026-12-21).
   The words in About are a UI proposal (34d).
4. **Staging**: `staging-deploy.yml` takes the website tag; `ci-commit.sh` holds it while a release is in progress. It is
   refused unless staging and production serve the same data release, and `site_gate --building` passes.
5. **Live**: a workflow in its own GitHub Environment with the owner as required reviewer, `deploy/prod/site.sh` called,
   not copied, from the commit that passed staging, then the production smoke. Its Cloudflare token reaches the
   production site Worker only; narrow the staging token too (secrets.md: made from the account's Workers template).
6. **Put back**: a button that runs `wrangler rollback` for the site, after checking the old site can read the live data.

## Steps (a PR each, second review each: W69)

- [ ] 1. The website-only check and the bump rule, with tests on past changes of each kind.
- [ ] 2. `release --cut --web` and the counter.
- [ ] 3. The staging deploy, proved on a real website change (T1152 is a good first one).
- [ ] 4. The live deploy and the put-back, rehearsed on staging.
- [ ] 5. The runbook and A7's new line (the owner agrees its words).

Not checked: the site build's time and memory on a runner; whether a Cloudflare rollback returns the static files too;
the exact rights of the narrow token.
