# Search Console exports

Raw exports from Google Search Console (property `sc-domain:canifishthis.ca`, Indexing > Pages), one folder per
export date, kept so later checks can compare against them. Search Console keeps only 16 months and each issue export
holds at most 1,000 example URLs, so the counts below are the totals and the CSVs are samples.

Each folder: `coverage/` (the Pages report: `chart.csv` daily indexed / not indexed / impressions, `critical-issues.csv`
the counts by reason) and one `<reason>.csv` per "Why pages aren't indexed" row (URL, last crawled).

## 2026-12-09

Indexed 21,736, not indexed 19,205 (chart as of 2026-12-03). Sitemap: 20,512 URLs.

| Reason | Pages | What it was (checked 2026-12-09) |
|---|---|---|
| Discovered - currently not indexed | 12,037 | sample: 939 water, 45 gauge, 14 region list pages, /about, /topic/fly-only; none of the top 100 (`../index-requests-top-100.md`) |
| Duplicate, Google chose different canonical | 5,008 | sample: 883 old `/waterbody/` URLs (all now 301 to their `/water/` page: clears on recrawl), 117 `/water/` pages, mostly same-name waters whose pages are ~99% the same text (e.g. Hillgren Lakes no. 1 / no. 2) |
| Page with redirect | 1,809 | old `/waterbody/` and `/?show=` URLs: expected |
| Crawled - currently not indexed | 279 | 206 `/waterbody/`, 63 `/water/`, data feed JSON on `data.canifishthis.ca` |
| Duplicate without user-selected canonical | 61 | all `/?show=wbk:…` / `/?show=gnis:…`: the home page with no canonical (fix: redirect each to its water page) |
| Not found (404) | 5 | data / feeds / data-staging hosts and bare `/waterbody/` (data hosts have no robots.txt) |
| Alternate page with proper canonical tag | 4 | not exported |
| Redirect error | 1 | `/water/stamp-river/`: now a clean 301 |
| Excluded by noindex | 1 | `staging.canifishthis.ca`: intended |

Manual index requests: ranks 1-40 of `../index-requests-top-100.md` were already "on Google" (T1011).
