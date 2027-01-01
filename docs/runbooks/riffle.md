# RIFFLE, our own river forecast: the daily run

What it is: each morning a GitHub job (`.github/workflows/feeds-riffle.yml`) reads the gauges, the rain that fell and the weather forecasts, and writes
nine days of flow for each of 387 B.C. gauges to one private file. The feeds worker starts it (`app/workers/feeds/src/riffle.ts`), from 12:12 UTC (5:12 a.m.
in summer, 4:12 in winter). It is in the app only once `RIFFLE_SHOW` is on. The code is `pipeline/gauges/riffle/`.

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

5. **Showing it in the app** (T2175, apps from 1.1.0 on; the owner, 2027-01-01: "As soon as 1.1.0 is out"; the card said: marked BETA, once it has run well on staging for a few days): the same way, `RIFFLE_SHOW = "on"`. The next gauge run writes `feeds/live/models.json`, and "Forecast from" appears in the app with
   RIFFLE, CLEVER, COFFEE and ELF. Look at `/status.json`: the gauge run's `counts.models` is 4. Out of the app again: `"off"` and deploy; the blend was never touched.
   The last `models.json` stays on R2, but no index names it, so no app reads it.

Off again: `RIFFLE_RUN = "off"` and deploy.

## SILT, how clear the rivers are, by the worker (T2179, the owner, staging)

After steps 1 to 4 above, and with SILT's `bundle.zip` in `private/feeds/clarity/` (`silt.md`, T2177). Each step is a merged pull request and `bash deploy/staging/feeds.sh`.

1. `SILT_RUN = "on"`: the morning run makes the clarity file too. The next morning `private/feeds/clarity/latest.json` is of today. If not, the daily email says so.
2. `SILT_SHOW = "on"`: the next gauge run names the file in the index, and an app that can read it does. On `/status.json` the gauge run's `counts.clarity` is 1. At 0 the
   feed is "degraded", and its `held` line says why.

Off again: `SILT_SHOW = "off"` takes it out of the app at the next gauge run, `SILT_RUN = "off"` stops making it; deploy. Files left in `feeds/live/clarity/` are read by nobody.

## Production, once 1.1.0 is out and staging has run well for a few days (the owner)

The workflow refuses production until all of this is done, and the production worker then says so by email, never writing to staging.

1. Make R2 keys for the production bucket only, and set them as `PROD_R2_ACCESS_KEY_ID` and `PROD_R2_SECRET_ACCESS_KEY` in the GitHub Environment `feeds` (`secrets.md`).
2. Put `bundle.zip` and staging's newest `state.npz` into `bc-fishing-regulations/private/feeds/riffle/`, as in step 1 above with that bucket's name.
3. Merge a pull request (one review: it opens a guard) that uncomments `production` in `feeds-riffle.yml`, lets its guard pass the production bucket, and uses the two new keys for it.
4. In the same pull request `RIFFLE_RUN = "on"` in `wrangler.prod.toml`; then `bash deploy/prod/feeds.sh` from main. The next morning its `latest.json` is of yesterday.
5. `RIFFLE_SHOW = "on"` there and deploy once more. Out again: `"off"` and deploy.

## When something is wrong

- **"RIFFLE has been worse than no change since …":** three days in a row the middle gauge was further from what RIFFLE told the
  morning before than from the flow it started from. By chance once or twice a year. Look at
  the run's summary on GitHub and at `private/feeds/riffle/check.json`; if in doubt set `RIFFLE_SHOW = "off"`.
- **The app lists no RIFFLE though it is switched on:** its forecast is over 30 hours old or its file was refused; the gauge feed is "degraded" and its `held` line says which, on `/status` and in the alert.
- **A day was missed:** nothing to do. The next run reads the missed days first (up to 90; 88 days took 2 minutes).
- **"the state is of …, it must be 1 to 90":** put an older or newer `state.npz` up. The daily backup holds 30 days of them.
- **"only N of 387 gauges":** Water Office answers badly. The worker starts the run once more two hours later.
- **"RIFFLE ran without …"** (told once a month for each): a stand-in was used. `hrdps` is Canada's 2.5 km forecast (then the U.S. one alone), `final rain <day>` the
  final rain analysis (then the early one), `temperature <day>` a U.S. analysis (then the forecast 6 hours before it). Any other missing input stops the run.
- **A river's high-water line, the model or the list of gauges changed:** a new bundle, and a state made with it. Never one without the other: the run refuses a state
  made with another bundle. It tells them apart by
  the version in the bundle's `about.json`, so every new bundle needs a new one.
