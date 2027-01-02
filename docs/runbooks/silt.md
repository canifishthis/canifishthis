# SILT, how clear the rivers are: the daily step

What it is: right after RIFFLE's morning run (`feeds-riffle.yml`, [riffle.md](riffle.md)) the same GitHub job works out how clear each of 10,452 stretches of river is likely to be
today and the eight days after, in four steps. It reads RIFFLE's forecast and the rain and flow that run already fetched, and the live release's list of sections. The code is
`pipeline/gauges/silt/`. Nothing of it is in the app yet. How the feeds worker passes it on is its own
part of [riffle.md](riffle.md).

Files, all in the bucket's `private/feeds/clarity/`, never served:

| file | what |
|---|---|
| `bundle.zip` (2 MB) | everything the model learned; made outside this repo |
| `<section handles>.json` (220 KB, 20 KB zipped) | the newest answer for the live release's sections (`river-clarity/1`) |
| `places-<set>.json` (460 KB) | points about every 2 km along each stretch, for the map (`clarity-places/1`, T2180); and from which zoom the map draws it (`z`, T2193); the same every day until a new bundle |
| `latest.json` | written last: when, and which files (`clarity-run/1`) |

## How good it is

Past forecasts (2016 to 2025) against 8,939 lab samples, whole neighbourhoods kept out of the learning: how much of the differences between samples it explains.

| | days 1 to 4 | days 5 and 6 | days 7 to 9 | the usual level of the season alone |
|---|---|---|---|---|
| all days | 52 to 56 % | 51 % | 49 to 53 % | 41 to 43 % |
| heavy rain that day | 34 to 48 % | 35 % | 28 to 36 % | -2 to 7 % |

The right step 62 times in 100 on days 1 to 4 and 61 after, at most one step off 93 times. In heavy rain the later days are clearly less sure.

Two things in the bundle since 2027-01-02: the height of the land (`piece_warmer`: a weather map's cell is 25 km wide, so rain in a valley was read as the snow of the peaks), and the
land burned in the last five summers (`burned`; where over 15 % burned the water was about twice as muddy as told). **Fires age: make a new bundle each autumn.**
SILT tells the lower Cheakamus coloured or muddy on 32 of its 40 rainiest winter storms of 2012 to 2026, but the water above Culliton Creek on 30, which anglers say stays clearer.

A bundle can also hold `level` (T2206): log10 of what a stretch's finished NTU is multiplied by, where anglers' reports show that SILT lies off. Since
2027-01-02: x 2 on the Vedder River and the lowest piece of the Chilliwack (km 0 to 11.5), x 0.7 on the Squamish from its mouth to km 49.5. A bundle without it
runs as before. Code from before T2206 ignores it without a word, so the code is merged first.
**A bundle made anew drops `level` without a word: add it again** (`mkbundle4-level.py`, beside the bundle's scripts).

## Turning it on (the owner, staging), once RIFFLE runs

1. Put the bundle up, from the repo's root (here it was saved in `~/Downloads`):
   ```
   npx --prefix app wrangler@4.171.1 r2 object put --remote bc-fishing-regulations-staging/private/feeds/clarity/bundle.zip --file ~/Downloads/bundle.zip
   ```
   RIFFLE has a `bundle.zip` of its own (9 MB) in another folder: the size tells them apart, and each step refuses the other's file.
2. One run by hand that keeps nothing: `gh workflow run feeds-riffle.yml --ref main -f upload=false -f clarity=true`. Its summary has a second line,
   `SILT … for <today>: about 9,800 sections, 93% of 10452 stretches answered`.
3. Every morning by itself: only once the feeds worker asks for it. Its switch `SILT_RUN`, and `SILT_SHOW` for the app, are in [riffle.md](riffle.md), "SILT".
   While it is off the worker starts RIFFLE without it.

## When something is wrong

- **The job is green but a clarity step is red:** on purpose. RIFFLE's forecast is kept first and never waits for this. The app reads a clarity file for 30 hours, then shows none.
- **"RIFFLE's run left no shared.npz"** or **"RIFFLE's forecast starts on …, and today is …"**: a warning, nothing is written. The second is normal for a hand run of an earlier day.
- **"only N% of the stretches have an answer":** too many gauges are silent, or the rain analysis has gaps. The next morning's run tries again.
- **"the rain of … is unknown for N% of the land":** Canada's rain analysis of that day is broken. Nothing is written; the next morning's run tries again.
- **RIFFLE got more gauges:** nothing to do. SILT finds the ones it learned by name; to use the new ones it needs a new bundle.
- **"format 1 …, this code reads 2":** the bundle is from before T2180. Put the newest one up.
- **A new release with other sections:** the next run writes the file for it by itself.
