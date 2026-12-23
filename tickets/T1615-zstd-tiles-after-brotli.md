# T1615 — Switch the map tiles from brotli to zstd, if it has no drawbacks

Status: PARTIAL — the atlas is zstd in 1.1.0 (T1445, on release/1.1.0); left (Claude): the basemap switch, with the stocked lakes data build (T200)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1615 | Switch the map tiles from brotli to zstd, if it has no drawbacks | PARTIAL | — | the basemap: 118.5 -> 103.2 MB, but every phone downloads it again; with T1119, once |

Release: next release
Affects: data, both apps

## Owner
- [ ] 2026-12-16 — on the T1445 codec pick: "Is zstd slower? Brotli for now maybe zstd in future if no draw backs"
- [ ] 2026-12-16 — "Add ticket to switch then in future"

## State 2026-12-21
T1445 took zstd over brotli (owner 2026-12-18), so the 1.1.0 candidate r-82fc4a03690c has a zstd atlas (136.2 -> 122.0 MB)
and all three readers. Its basemap is still the live gzip one: a zstd copy was built on the Mac (basemap-f988a7eff6be,
103.2 MB) and not switched on, because every phone would download it again. T1119 changes the basemap anyway: do both once.

## Why
c1 note: zstd decodes faster than brotli. With a dictionary it measured 28.7 MB smaller on the live tiles (254.7 MB),
against brotli's 13.4 MB (T1445, `T1445-brotli-tiles-decoded-by-our-tile-server.md`).

## Plan
1. Check the drawbacks first and write them here: a native zstd library on Android and on iOS (iOS has no system
   decoder), the app size it adds, a self-hosted web decoder, and the dictionary shipped next to the archives.
2. If the owner still wants it, add compression 4 (zstd) to both phone tile servers and the web reader, beside brotli.
3. Build with zstd, measure MB and the decode time on a phone, and switch only if panning is not slower.

## Acceptance
All three platforms draw zstd archives, MB and decode cost are measured, and the owner picked the switch. Size: M.
Depends: T1445.
