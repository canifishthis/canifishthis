# T1196 — `mergeNav` takes a joined span's ends from the pieces that have them; then Klinaklini and MacMillan stop reading "Mouth → Source"

Status: IN PROGRESS — app change in 0.12.0; the pipeline line built (c57c359da, 1.0.1 lane C); left: the 1.0.1 data build carries it.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1196 | `mergeNav` takes a joined span's ends from the pieces that have them; then Klinaklini p1 and MacMillan p2 stop reading "Mouth → Source" | IN PROGRESS | 50e449c8f, c57c359da | the 1.0.1 data build carries the pipeline line; its diff shows MacMillan p2 only |

Release: this release
Affects: data

Source: the owner, 2026-11-26 (planning chat), on the #312 final table, verbatim: Klinaklini / MacMillan "Mouth →
Source": "Plain \"Side channel\" / \"3 side channels\" (Recommended)". #312's round 4 did not build it: the reviewer
confirmed that a null end throws in installed apps when `mergeNav` joins pieces. Related: T1172 / #312 (names), T1176,
T1191 (the naming model; its composer replaces these joins later).

## Work
1. **App (first).** When `mergeNav` joins a span of pieces, take the joined span's start and end from the pieces that
   HAVE them. Today a null end throws (`app/packages/core/src/waterNav.ts` around lines 300 and 421; `ends.ts`
   lines 48-49: `spanName`). A joined span with no end at all reads as the plain count, not as a throw.
2. A test: join a piece with both ends to one with a null end, and two null ends; the first keeps its ends, the
   second gives the plain label, none throws.
3. **Pipeline (after the app has shipped).** The one-line follow-up that stops the data writing "Mouth → Source" on
   Klinaklini p1 and MacMillan p2: the plain "Side channel" / "3 side channels". It must not reach a phone before
   the app change, or an installed 0.9.x app throws. Releases: the app first, the data after (display version stays 20).

## Acceptance
`mergeNav` and `spanName` never throw on a null end (a test fails without the change); the two waters read "Side
channel" / "3 side channels" in the app and on the web after the data follows.

Depends: #312 (merged). Severity: medium (a throw on a real water once the data changes). Model: Sonnet. Size: S (app), XS (pipeline). Owner: no.

## 1.0.1 (lane C, 2026-12-16)
- Every app the data reaches has the change: the data's minimum app is 0.12.0 (50e449c8f is in 0.12.0).
- Live r-b533cb47afd5: Klinaklini has no side-only piece any more (two main-stem parts, mouth → Region 1 boundary →
  source); MacMillan Creek p2 still ships `lo: mouth`, `hi: source` ("Mouth → Source", subtitle "Side channel").
- Built (c57c359da): `builders._names` keeps a cut-run side piece's ends only where both name a place
  (`part.named_end`); else no ends and no other rung (`bare_piece`; a "side channel into <lake>" token would end a
  joined span's name). Tests in `test_t1140_inside_area.py`, two mutations proved.
- Expected in the data build's display diff: MacMillan Creek (gnis:38913) p2 `lo`/`hi` mouth/source → null; nothing else.
