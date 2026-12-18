# T1615 — Switch the map tiles from brotli to zstd, if it has no drawbacks

Status: OPEN — later (after 1.0.1): follows T1445 (brotli), owner 2026-12-16

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1615 | Switch the map tiles from brotli to zstd, if it has no drawbacks | OPEN | — | later, after T1445 ships brotli |

Release: next release
Affects: data, both apps

## Owner
- [ ] 2026-12-16 — on the T1445 codec pick: "Is zstd slower? Brotli for now maybe zstd in future if no draw backs"
- [ ] 2026-12-16 — "Add ticket to switch then in future"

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
