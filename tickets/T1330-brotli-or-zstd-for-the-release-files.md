# T1330 — Brotli or zstd for the release files: measure what a second decoder would save across the app

Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1330 | Brotli or zstd for the release files: measure what a second decoder would save across the app | OPEN | — | measure every release file and the tiles' transfer under brotli / zstd vs gzip -9, against the decoder's cost |

Source: owner 2026-11-30, on the T1328 size study (water facts: brotli -11 %, zstd -6 % over gzip -9; a brotli decoder
carries a ~120 K dictionary): "maybe brotli and zstd will help with other parts of the app though so this could be a
future ticket to look at." Work: per release file (`pipeline/deliver/release/build.py` ships gzip -9, the app decodes
with fflate) measure brotli -q11 and zstd -19 (with and without a trained dictionary), sum the win, and weigh it against
the decoder's bundle size on web and phone and the CDN's own content encoding. Acceptance: one table, one recommendation.
Depends: none. Size: S. Owner: picks after the numbers. Default: gzip stays.
