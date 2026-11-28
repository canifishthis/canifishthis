# T1271 — The other first-visit speed-ups: compression, fonts, the tap's reads together

Status: PARTIAL — item 1 built on the branch (b41e8cc45, fix commit after it) but HELD; left: owner: see ## Owner (item 1 worker-first risk, item 2 br data files, fonts); items 4, 5, 6, 7 measured, no real gain, not built.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1271 | The other first-visit speed-ups: compression, fonts, the tap's reads together | PARTIAL — item 1 held for the owner | b41e8cc45 | owner: see ## Owner: item 1 worker-first on the script path, item 2 option A/B/C, fonts; then deploy checks |

Source: T737 follow-up measurements (owner asked "are there no other easy speedups?", 2026-11-27/28; planning notes
`owner-questions/T737/NOTES.md`, ranking items 1, 2, 4, 5, 6, 7). Parent: T737. The notes measured the STAGING site (an older
build); main already has the low-bandwidth mode, so every item is re-measured on a main build before it is built.

## Work
1. JS bundle as brotli (today zstd from the CDN): where the web build is hosted and who picks the encoding; repo-side only.
2. Release data files as brotli for the web: a design with numbers only if it needs a manifest / contract change.
4. Only the fonts the first screen draws are waited for.
5. The tap's five reads (geo, water-N, cw-through, regs-N, access) started together, if independent.
6. Start-up feed calls deduped.
7. `bc_outside.geojson` served compressed (it is octet-stream today).

## Acceptance
One before / after table per item (map usable, first tap card / name / answer; slow 4G, good 4G, wifi; 3+ runs, medians).
An item that gains nothing is recorded with its numbers and not built. Not touched: the start gate (T737 branch), the boot
picture, code-splitting maplibre (T914), any deploy or live service.
Depends: T737. Size: M. Owner: no. Default: build only what measures a gain.

## Result (2026-11-28; numbers: night-notes-2026-11-28-finish-up/T1271/REPORT.md)
Slow 4G medians, usable / first-tap answer, today 14.83 / 17.30 s. 1: JS brotli 11 13.92 / 17.21 (bundle 1,154,918 -> 957,092 B), built, held.
2: data files as brotli 14.68 / 14.53 (design only, below). 4, 5, 6, 7: no real gain (fonts: 5 of 8 faces drawn, JetBrains 40 KB wasted;
tap reads bandwidth-bound; feed duplicates <= 0.25 s; mask <= 0.2 s), not built. Follow-up (not done): item 7's one-line fix is in the report
(upload.sh `--include "*.geojson"` with Content-Type application/json) if it is ever wanted.

## Owner
- [ ] 2026-11-28 — Item 1 (JS as brotli, -0.9 s map usable on slow 4G, nothing on good 4G / wifi): it needs `run_worker_first` on
  `/_expo/static/js/web/*`, which puts the entry bundle behind the worker. On the Workers FREE plan a request that matches `run_worker_first`
  gets a 429 once the daily request limit is passed, while plain static assets are free and unlimited: hitting the cap would blank the whole
  app for everyone until the reset (today only water pages, gauges, trailing-slash redirects and v1 paths run the worker). Each cold visit adds
  2 worker calls (index + later script). WHAT THE REPO KNOWS: nothing: no file names the account's Workers plan or the daily worker request
  volume (searched wrangler tomls, deploy/, docs, runbooks, tickets; only R2's free tier (T1089) and the GitHub org's free plan are
  named). UNKNOWN; no live account was queried. Options: A) do not ship item 1 (recommended until the plan and headroom are known);
  B) ship it once the owner confirms the Workers Paid plan (or daily headroom well over 2 calls x cold visits); C) NO worker in the script
  path: a Cloudflare zone Compression Rule preferring brotli over zstd for JS (a dashboard / API setting, outside the repo: an owner step). C is an
  ESTIMATE only: the edge compresses on the fly below quality 11; a local brotli of the same bundle gives q4 1,178,559 B (larger than the
  edge's zstd 1,154,918), q5 1,085,335 B (-6%, about 0.35 s on slow 4G), q6 1,071,040 B, vs q11 957,092 B stored. The edge's real level is not known.
- [ ] 2026-11-28 — Item 2 (release data files as brotli for the web, slow-line first tap 17.3 -> 14.5 s): A) web-only worker change + upload step
  (recommended; built in the release chat); B) every client that sends br (iOS URLSession does); C) leave.
- [ ] 2026-11-28 — Fonts: A) leave (recommended); B) system-face first paint then swap (-1.3 s map usable on slow 4G, changes the look: needs shots).

## Staging checks for whoever deploys item 1 (reviewer's list)
a) a br client gets the stored bytes: right Content-Length, `Content-Type: text/javascript`, `Content-Encoding: br`, `Vary: Accept-Encoding`;
b) gzip-only, identity and no-header clients get valid JavaScript (not br bytes); c) not double-compressed (decodes once to the script);
d) no "no stored brotli" / "could not be read" lines in `wrangler tail`; e) latency of a worker-first script request vs before;
f) the Workers plan and the daily headroom (Owner line above); g) the water pages' encoding now follows the client's own Accept-Encoding too
(cf.clientAcceptEncoding), a change from T279 (a gzip-only client used to get br); h) this branch must be on GitHub before any staging upload.
