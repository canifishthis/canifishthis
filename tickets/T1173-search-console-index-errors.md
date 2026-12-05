# T1173 — Google Search Console: duplicate, redirect and redirected pages not indexed

Status: OPEN — future (owner 2026-11-26: "add as a ticket for future"); the first step is the owner's export

Holds the Search Console family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1173 | Google Search Console: duplicate, redirect and redirected pages not indexed | OPEN — future (owner 2026-11-26) | — | owner: export the affected URL lists from Search Console; then a web lane: canonical tags, redirect rules, sitemap; plus T1015, T1090 (merged) |

Source: Google Search Console emails of the night of 2026-11-25, three new reasons pages are not indexed:
"Duplicate without user-selected canonical", "Redirect error", "Page with redirect". The emails give no URLs.
Owner, 2026-11-26: "add as a ticket for future". Related: T1152 (what the site tells search engines).

## Work
1. Export the affected URL lists from Search Console (Pages report, each reason, Export). Only the owner can log in.
2. Canonical tags: every water page and part page names itself, in one form, as its canonical address.
3. The site's redirect rules: trailing slash, www against the bare domain, http against https. Each old form goes in
   one hop to the final address; no loops, no chains.
4. The sitemap lists only final addresses (no address that redirects).
5. Ask Search Console to validate the fix; record the counts before and after here.

## Acceptance
The three reasons' counts fall to zero (or each left address has a reason here) within one Search Console
validation; a test checks that every sitemap address answers 200 with itself as canonical. Severity: low (search
reach). Model: Sonnet. Size: S–M.

## Owner

- [x] 2026-11-26 — Google's three new index errors → "add as a ticket for future" (2026-11-26)
- [ ] 2026-11-26 — When this starts: export the three URL lists from Search Console and send them. Default: the ticket waits for them.
- [ ] 2026-11-22 — In Search Console (URL inspection) check what Google renders on `/water/` pages. (from T1015)

## Merged in 2026-12-04 (T1412)

Owner 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T1015 — Google's renderer runs the web app on cached old releases: what does the indexed page show? (from T1015-crawler-renders-app-on-stale-release.md)
- Status when merged: OPEN, next release batch, nothing built. Source: T1005 triage: one install (`a916f6f81cd61f75`, a search engine's page renderer) sent ~450 production crash reports from `/water/` pages 2026-11-19 → 11-23: 0.8.5's bundle booting manifests of r-fc137c4040fa / r-6258ffded676 / r-fec3fab4c5aa ("release … is not one this app reads": the boot stops on its error screen), 404s on pruned release files, "Wrong magic number for PMTiles archive". The static HTML of a water page carries the regulations; what Google RENDERS over it may be the app's error screen. Depends T1005 (crawler named from 127296a64).
- LEFT: (1) owner or a session with Search Console: URL Inspection → "Test live URL", rendered HTML and screenshot of two water pages (e.g. `/water/<slug>` for gnis:9657 and gnis:7776): does the rendered page still hold the page's text? His open line is in `## Owner`. (2) If the error replaces it: a crawler's run (core `webPlatformLine` says `web (crawler)`) keeps the static page's content when the app cannot boot (the app mounts beside it, never over it, until booted) and the boot failure is shown in the app's own frame; never a different page for crawlers than for readers (cloaking): the same fallback a reader whose boot fails gets. Size S-M.

### T1090 — `data.canifishthis.ca/robots.txt` answers 404 (Search Console) (from T1090-data-host-robots-txt-404.md)
- Status when merged: OPEN (0.10.1), nothing built. Source owner 2026-11-24 (planning chat), pasted from Search Console: "https://data.canifishthis.ca/robots.txt 11/19/26, 12:11 PM — Not Fetched - Not found (404)". "another ticket too".
- LEFT: (1) decide and write down what the data host tells crawlers. Trap: the web app loads its data from this host, so `Disallow: /` would stop Google's renderer fetching the data and pages would render empty (see T1015 above). Likely right: a `robots.txt` that allows fetching plus `X-Robots-Tag: noindex` on the data files (JSON, tiles, PDFs). (2) Serve it from the data worker / bucket on production and staging (staging stays `noindex` everywhere) and add it to the release smoke check. (3) Check the other hosts the same way (`build.canifishthis.ca`, the feeds worker host, staging): each answers `robots.txt` with a deliberate 200. (4) After the production deploy (the owner's), the owner re-tests in Search Console. Acceptance: `robots.txt` 200 on every host with the intended rules; a data file carries the header; the smoke check fails without it; pages still render with data in URL inspection. Severity low; Sonnet; S; owner: production deploy and re-test.
