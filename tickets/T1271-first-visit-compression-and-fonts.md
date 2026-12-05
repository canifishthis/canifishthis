# T1271 — The other first-visit speed-ups: compression, fonts, the tap's reads together

Status: PARTIAL — item 1 (scripts through the Worker) ships in 0.10.0: staging first with the eight checks; item 2 and fonts after 0.10.0; items 4-7 no real gain, not built; left (Claude): the staging site deploy and the eight checks

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1271 | The other first-visit speed-ups: compression, fonts, the tap's reads together | PARTIAL — item 1 ships in 0.10.0 | b41e8cc45 | staging site deploy and the eight checks (a to h); item 2 and fonts after 0.10.0; the web animation sheet stays (owner 2026-11-28: "we want the animation"); plus T1335 (merged) |

Source: T737 follow-up measurements (owner asked "are there no other easy speedups?", 2026-11-27/28; planning notes
`owner-questions/T737/NOTES.md`, ranking items 1, 2, 4, 5, 6, 7). Parent: T737. The notes measured the STAGING site (an older
build); main already has the low-bandwidth mode, so every item is re-measured on a main build before it is built.

## Work
1. JS bundle as brotli (today zstd from the CDN): where the web build is hosted and who picks the encoding; repo-side only.
2. Release data files as brotli for the web: a design with numbers only if it needs a manifest / contract change.
4-7. Fonts the first screen draws; the tap's five reads together; start-up feed calls deduped; `bc_outside.geojson` compressed.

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
- [x] 2026-11-28 — Item 1 (JS as brotli, -0.9 s map usable on slow 4G): it needs `run_worker_first` on `/_expo/static/js/web/*`; on the Workers
  FREE plan a worker-first request gets a 429 past the daily limit, which would blank the app. Options were A) leave out, B) ship once the plan
  is Paid, C) a zone Compression Rule (estimate only; full text in git history, b9052f6df). → "I looked: it is Workers Paid" (2026-11-28)
- [ ] 2026-11-28 — Item 2 (release data files as brotli for the web, slow-line first tap 17.3 -> 14.5 s): A) web-only worker change + upload step
  (recommended; built in the release chat); B) every client that sends br (iOS URLSession does); C) leave.
- [ ] 2026-11-28 — Fonts: A) leave (recommended); B) system-face first paint then swap (-1.3 s map usable on slow 4G, changes the look: needs shots).

## Staging checks for whoever deploys item 1 (reviewer's list)
a) a br client gets the stored bytes: right Content-Length, `Content-Type: text/javascript`, `Content-Encoding: br`, `Vary: Accept-Encoding`;
b) gzip-only, identity and no-header clients get valid JavaScript (not br bytes); c) not double-compressed (decodes once to the script);
d) no "no stored brotli" / "could not be read" lines in `wrangler tail`; e) latency of a worker-first script request vs before;
f) the Workers plan and the daily headroom (Owner line above); g) the water pages' encoding now follows the client's own Accept-Encoding too
(cf.clientAcceptEncoding), a change from T279 (a gzip-only client used to get br); h) this branch must be on GitHub before any staging upload.

## Merged in 2026-12-04 (T1412)

Owner 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T1335 — Brotli or zstd for the release files: measure what a second decoder would save across the app (from T1335-brotli-or-zstd-for-the-release-files.md)
- Status when merged: OPEN, nothing built. Source: owner 2026-11-30, on the T1332 size study (water facts: brotli -11 %, zstd -6 % over gzip -9; a brotli decoder carries a ~120 K dictionary): "maybe brotli and zstd will help with other parts of the app though so this could be a future ticket to look at."
- LEFT: per release file (`pipeline/deliver/release/build.py` ships gzip -9, the app decodes with fflate) measure brotli -q11 and zstd -19 (with and without a trained dictionary), sum the win, weigh it against the decoder's bundle size on web and phone and the CDN's own content encoding; fold in this ticket's item 2 numbers (release data files as brotli for the web, 17.3 -> 14.5 s slow-line first tap) so one table answers both. Acceptance: one table, one recommendation. Default: gzip stays. Size S; the owner picks after the numbers.
