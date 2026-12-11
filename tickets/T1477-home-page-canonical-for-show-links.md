# T1477 — Home page has no canonical: Google lists `/?show=…` links as duplicate pages

Status: OPEN — 0.12.1 (owner 2026-12-09: yes, ticket for 0.12.1)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1477 | Home page has no canonical: `/?show=…` links listed as duplicates | OPEN | — | all (Claude): canonical on `/`, test, staging check |

Source: Search Console export 2026-12-09 (`docs/seo/search-console/2026-12-09/`): all 61 "Duplicate without
user-selected canonical" URLs are `https://canifishthis.ca/?show=wbk:…` / `?show=gnis:…`, and many `?show=wsc:…`
rows sit under "Page with redirect". Checked 2026-12-09: `/?show=wbk:329136002` answers 200 with no
`<link rel="canonical">` and no robots tag; `/` has no canonical either.

## Not a redirect
`?show=<item>` is a live app link: a water page's ‹ and ×, and the region / topic / letter pages, open the map at the
water with it (`app/packages/ui/src/startLink.ts` ~L178, ROUTE_KEYS). Redirecting it to `/water/<slug>` would break
those buttons. Owner first asked for a redirect (2026-12-09); this ticket does the safe form instead.

## Work
Give the home page `<link rel="canonical" href="https://canifishthis.ca/">` in the built HTML (the site build that
writes the pages' canonicals: `app/tools/seo/`), so Google folds every `?show=` / `?fit=` variant into `/` and the
app still reads the query. Staging keeps its noindex. Test: the built `index.html` carries the canonical; smoke
(`app/tools/smoke-staging.mjs`) checks it. Then the owner validates "Duplicate without user-selected canonical" in
Search Console after the prod deploy. Size: S.
