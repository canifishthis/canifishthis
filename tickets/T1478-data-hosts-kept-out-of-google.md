# T1478 — Data and feeds hosts are crawled by Google: robots.txt and noindex on them

Status: OPEN — 0.12.1 (owner 2026-12-09: yes, ticket for 0.12.1)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1478 | Data and feeds hosts crawled by Google: robots.txt + noindex | OPEN | — | all (Claude): staging; prod deploy is the owner's |

Source: Search Console export 2026-12-09 (`docs/seo/search-console/2026-12-09/`): "Not found (404)" lists
`data.canifishthis.ca/release/…/core-1-….sqlite.gz`, `data.canifishthis.ca/feeds/live`, `feeds.canifishthis.ca/`,
`data-staging.canifishthis.ca/`; "Crawled - currently not indexed" lists `data.canifishthis.ca/feeds/cards/08NM083.json`
and others. Checked 2026-12-09: `robots.txt` on data, feeds and data-staging answers "Not Found"; no X-Robots-Tag.

## Work
On every non-site host (data, data-staging, feeds, the feeds placeholder): `/robots.txt` answers
`User-agent: *` / `Disallow: /`, and every response carries `X-Robots-Tag: noindex, nofollow` (as staging's site
already does: `deploy/staging/site.sh` L89-91). Config: `deploy/prod/data.wrangler.toml`, `deploy/staging/data.wrangler.toml`,
`deploy/prod/feeds-placeholder.wrangler.toml`, `app/workers/feeds/`. The app's fetches must keep working (robots does
not affect them; check CORS and caching headers are unchanged). Smoke: `app/tools/smoke-staging.mjs` (and
`--production`) checks robots and the header on each host. Staging deploy by Claude; prod by the owner. Size: S.
