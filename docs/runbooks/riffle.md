# RIFFLE, our own river forecast: the daily run

What it is: each morning a GitHub job (`.github/workflows/feeds-riffle.yml`) reads the gauges, the rain that fell and the weather forecasts, and writes
nine days of flow for each of 387 B.C. gauges to one private file. The feeds worker starts it (`app/workers/feeds/src/riffle.ts`), from 12:12 UTC (5:12 a.m.
in summer, 4:12 in winter). Nothing of it is in the app. The code is `pipeline/gauges/riffle/`.

Files, all in the bucket's `private/feeds/riffle/`, never served:

| file | what |
|---|---|
| `bundle.zip` (9 MB) | everything the model learned; made outside this repo, changes about once a year |
| `state.npz` (0.2 MB) | snow, soil and recent flow, two days behind; each run starts from it and replaces it last |
| `latest.json` | the newest forecast (`riffle-run/1`) |
| `runs/<day>.json` | every forecast kept, for scoring later |

## Turning it on (the owner, staging)

1. Put the two files up, from the repo's root (here they were saved in `~/Downloads`):
   ```
   B=bc-fishing-regulations-staging/private/feeds/riffle
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/bundle.zip --file ~/Downloads/bundle.zip
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/state.npz --file ~/Downloads/state.npz
   ```
2. One run by hand that keeps nothing: `gh workflow run feeds-riffle.yml --ref main -f upload=false`. Its summary says
   `RIFFLE after <yesterday>: 333 of 387 gauges …`. Under 250 gauges it fails on purpose.
3. Merge a pull request that sets `RIFFLE_RUN = "on"` in `app/workers/feeds/wrangler.toml`, then deploy from main: `bash deploy/staging/feeds.sh`. Unmerged,
   the next deploy turns it off again. The worker starts the job with its `GITHUB_DISPATCH_TOKEN` (`secrets.md`), as it does the others.
4. The next morning `latest.json` is of yesterday. If not, the daily email says why.

Off again: `RIFFLE_RUN = "off"` and deploy. Production is refused by the workflow until its option is uncommented there.

## When something is wrong

- **A day was missed:** nothing to do. The next run reads the missed days first (up to 90; 88 days took 2 minutes).
- **"the state is of …, it must be 1 to 90":** put an older or newer `state.npz` up. The daily backup holds 30 days of them.
- **"only N of 387 gauges":** Water Office answers badly. The worker starts the run once more two hours later.
- **"RIFFLE ran without …"** (told once a month for each): a stand-in was used. `hrdps` is Canada's 2.5 km forecast (then the U.S. one alone), `final rain <day>` the
  final rain analysis (then the early one), `temperature <day>` a U.S. analysis (then the forecast 6 hours before it). Any other missing input stops the run.
- **A river's high-water line, the model or the list of gauges changed:** a new bundle, and a state made with it. Never one without the other: the run refuses a state
  made with another bundle. It tells them apart by
  the version in the bundle's `about.json`, so every new bundle needs a new one.
