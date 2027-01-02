# SILT, how clear the rivers are: the daily step

What it is: right after RIFFLE's morning run (`feeds-riffle.yml`, [riffle.md](riffle.md)) the same GitHub job works out how clear each of 10,452 stretches of river is likely to be
today and the three days after, in four steps. It reads RIFFLE's forecast and the rain and flow that run already fetched, and the live release's list of sections. The code is
`pipeline/gauges/silt/`. Nothing of it is in the app yet. How the feeds worker passes it on is its own
part of [riffle.md](riffle.md).

Files, all in the bucket's `private/feeds/clarity/`, never served:

| file | what |
|---|---|
| `bundle.zip` (2 MB) | everything the model learned; made outside this repo |
| `<section handles>.json` (115 KB) | the newest answer for the live release's sections (`river-clarity/1`) |
| `places-<set>.json` (460 KB) | points about every 2 km along each stretch, for the map (`clarity-places/1`, T2180); the same every day until a new bundle |
| `latest.json` | written last: when, and which files (`clarity-run/1`) |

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
