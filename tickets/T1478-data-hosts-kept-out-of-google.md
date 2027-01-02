# T1478 — Data and feeds hosts are crawled by Google: robots.txt and noindex on them

Status: IN REVIEW — built and tested 2026-12-13 (branch feat/T1477-T1478-canonical-robots); owner: see ## Owner; proof: the staging deploy at the rc.3 cut (smoke checks robots + noindex on data, feeds), then the prod deploy.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1478 | Data and feeds hosts crawled by Google: robots.txt + noindex | IN REVIEW | — | 1.0.0 is in production; owner: Search Console Validate fix |

Release: this release
Affects: web app

Source: Search Console export 2026-12-09 (`docs/seo/search-console/2026-12-09/`): "Not found (404)" lists
`data.canifishthis.ca/release/…/core-1-….sqlite.gz`, `data.canifishthis.ca/feeds/live`, `feeds.canifishthis.ca/`,
`data-staging.canifishthis.ca/`; "Crawled - currently not indexed" lists `data.canifishthis.ca/feeds/cards/08NM083.json`
and others. Checked 2026-12-09: `robots.txt` on data, feeds and data-staging answers "Not Found"; no X-Robots-Tag.

## Work
(The data hosts' robots rule changed on 2027-01-01, below.) On every non-site host (data, data-staging, feeds, the feeds placeholder): `/robots.txt` answers
`User-agent: *` / `Disallow: /`, and every response carries `X-Robots-Tag: noindex, nofollow` (as staging's site
already does: `deploy/staging/site.sh` L89-91). Config: `deploy/prod/data.wrangler.toml`, `deploy/staging/data.wrangler.toml`,
`deploy/prod/feeds-placeholder.wrangler.toml`, `app/workers/feeds/`. The app's fetches must keep working (robots does
not affect them; check CORS and caching headers are unchanged). Smoke: `app/tools/smoke-staging.mjs` (and
`--production`) checks robots and the header on each host. Staging deploy by Claude; prod by the owner. Size: S.

## 2027-01-01: the data host lets crawlers read again
Google draws the site's pages with the data host's files. With `Disallow: /` there (production since 2026-12-16) a page drawn
without them showed only loading words on the home page, and only "Checking today's rules" on the Fraser and the Skeena (tried
on the live site with the host blocked, 2027-01-01; the 19 other waters tried kept their text). Now the data host answers
`Allow: /` and still says `noindex, nofollow` on every answer, which Google can only see when it may read. The feeds host
stays as it was: the pages asked nothing of it. Owner, 2027-01-01, on the small Google faults: "fix smaller problems for sure".

## Owner

- [ ] 2026-12-13 — deploy data (bc-fishing-r2), feeds placeholder, then validate in Search Console.
- [ ] 2027-01-01 — deploy the data worker again (`npx --prefix app wrangler deploy -c deploy/prod/data.wrangler.toml`), soon after the merge: until then `smoke-staging.mjs --production` fails on the data host's robots check. A day later (Google keeps a robots.txt for about a day) test the live address of `/` and `/water/fraser-river` in Search Console.
