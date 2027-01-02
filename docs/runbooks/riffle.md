# RIFFLE, our own river forecast: its run at each weather forecast

What it is: a GitHub job (`.github/workflows/feeds-riffle.yml`) reads the gauges, the rain that fell and the weather forecasts, and writes nine days of flow (or of
level, where a gauge sends only that) for 439 B.C. gauges to one private file. It is made to run at each new U.S. weather forecast: the one of 06 UTC from 12:12 UTC
(5:12 a.m. in summer, 4:12 in winter: the gauges' readings to 11 UTC must be in), those of 12, 18 and 00 UTC about 4 h 35 min after their hour. The feeds worker
(`app/workers/feeds/src/riffle.ts`) looks at 12 minutes past every hour and starts it once for each new one (T2181). The newest weather
forecast adds its first 48 hours of rain, which with the new readings moves today and the next days; the rest stays on the forecast of 12 UTC of the last whole day. It is in the app only once `RIFFLE_SHOW` is on. The code is `pipeline/gauges/riffle/`.

Only the run with the weather of 06 UTC is scored against CLEVER, COFFEE and ELF: a later one knows water that they did not.

Files, all in the bucket's `private/feeds/riffle/`, never served:

| file | what |
|---|---|
| `bundle.zip` (14 MB) | everything the model learned; made outside this repo, changes about once a year |
| `dams.zip` (0.8 MB) | what the step for the 53 gauges below dams learned (`pipeline/gauges/dams/`); made outside this repo too |
| `state.npz` (1.3 MB) | snow, soil and the last 98 days of flow, two days behind; each run starts from it and replaces it last |
| `latest.json` | the newest forecast (`riffle-run/1`): nine days per gauge, with `from` and `to`, between which 8 of 10 days come out, and `ice` where the gauge likely stands in ice (then the forecast is of the real flow, often far under the reading) |
| `runs/<day>.json` | the day's first forecast (weather of 06 UTC), held against the river two days on. `<day>` is the last whole day before it |
| `runs/<day>T<hour>.json` | the later ones, by the hour of their weather: 12, 18 and 00 (the evening after) |

## Turning it on (the owner, staging)

First the workers that read levels (T2181) and gauges below dams (`tickets/T2184-gauges-below-dams.md`) must be merged and deployed: the ones before them refuse the whole file. And before
`RIFFLE_SHOW` goes on, the app must say "below a dam" where a gauge is (the same ticket).

1. Put the three files up, from the repo's root (here they were saved in `~/Downloads`):
   ```
   B=bc-fishing-regulations-staging/private/feeds/riffle
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/bundle.zip --file ~/Downloads/bundle.zip
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/state.npz --file ~/Downloads/state.npz
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/dams.zip --file ~/Downloads/dams.zip
   ```
2. One run by hand that keeps nothing: `gh workflow run feeds-riffle.yml --ref main -f upload=false`. Its summary says
   `RIFFLE after <yesterday>, weather of …: 421 of 439 gauges …`. Under 250 gauges with a whole last day it fails on purpose.
3. (Done in the repo for staging on 2027-01-02, with `SILT_RUN`; the deploy is left.) Merge a pull request that sets `RIFFLE_RUN = "on"` in `app/workers/feeds/wrangler.toml`, then deploy from main: `bash deploy/staging/feeds.sh`. Unmerged,
   the next deploy turns it off again. The worker starts the job with its `GITHUB_DISPATCH_TOKEN` (`secrets.md`), as it does the others.
4. Within seven hours `latest.json` names a new weather run in its `weather`. Two missed within three days: the daily email says why.

5. **Showing it in the app** (T2175, apps from 1.1.0 on; the owner, 2027-01-01: "As soon as 1.1.0 is out"; the card said: marked BETA, once it has run well on staging for a few days): the same way, `RIFFLE_SHOW = "on"`. The next gauge run writes `feeds/live/models.json`, and "Forecast from" appears in the app with
   RIFFLE, CLEVER, COFFEE and ELF. Look at `/status.json`: the gauge run's `counts.models` is 4. Out of the app again: `"off"` and deploy; the blend was never touched.
   Not before the sources that the job reads are in the source list with their credits, for this and for `SILT_SHOW`; nor before the app says in words that a gauge is below a dam (T2183): 1.1.0 draws the wide range of such a gauge by itself, without them.
   The last `models.json` stays on R2, but no index names it, so no app reads it.

Off again: `RIFFLE_RUN = "off"` and deploy.

## SILT, how clear the rivers are, by the worker (T2179, the owner, staging)

After steps 1 to 4 above, and with SILT's `bundle.zip` in `private/feeds/clarity/` (`silt.md`, T2177). Each step is a merged pull request and `bash deploy/staging/feeds.sh`.

1. `SILT_RUN = "on"`: the first run of each day (about 12:12 UTC) makes the clarity file too. The next morning `private/feeds/clarity/latest.json` is of today. If not, the daily email says so.
2. `SILT_SHOW = "on"`: the next gauge run names the file in the index, and an app that can read it does. On `/status.json` the gauge run's `counts.clarity` is 1. At 0 the
   feed is "degraded", and its `held` line says why. `clarity_places` in the index names the file for the drops along the rivers (T2186); missing, `held` says why and the rest still shows.

Off again: `SILT_SHOW = "off"` takes it out of the app at the next gauge run, `SILT_RUN = "off"` stops making it; deploy. Files left in `feeds/live/clarity/` are read by nobody.

## Production, once 1.1.0 is out and staging has run well for a few days (the owner)

The production worker starts the job for production's own bucket. Without that bucket's keys the job stops at its guard, and the worker says so by email; it never writes to staging. Do 1 to 3 before the pull request of T2194 is merged.

1. Make R2 keys for the production bucket only (Object Read and Write), and set them as `PROD_R2_ACCESS_KEY_ID` and `PROD_R2_SECRET_ACCESS_KEY` in the GitHub Environment `feeds`:
   `gh secret set PROD_R2_ACCESS_KEY_ID --env feeds`, then the same with `PROD_R2_SECRET_ACCESS_KEY`. Without `--env feeds` every workflow of the repo could read them.
2. Save the three files that staging uses, all at the same time: `state.npz` belongs to the `bundle.zip` that made it.
   ```
   S=bc-fishing-regulations-staging/private/feeds/riffle
   npx --prefix app wrangler@4.171.1 r2 object get --remote $S/bundle.zip --file ~/Downloads/bundle.zip
   npx --prefix app wrangler@4.171.1 r2 object get --remote $S/state.npz --file ~/Downloads/state.npz
   npx --prefix app wrangler@4.171.1 r2 object get --remote $S/dams.zip --file ~/Downloads/dams.zip
   ```
   Then put them up for production:
   ```
   B=bc-fishing-regulations/private/feeds/riffle
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/bundle.zip --file ~/Downloads/bundle.zip
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/state.npz --file ~/Downloads/state.npz
   npx --prefix app wrangler@4.171.1 r2 object put --remote $B/dams.zip --file ~/Downloads/dams.zip
   ```
   Without `dams.zip` the forecast still comes, but the gauges below dams have no warning and no range.
3. 1.1.0's worker must be live on production, and `GITHUB_DISPATCH_TOKEN` set on it (`secrets.md`).
4. Merge the pull request of T2194 (it opens the workflow's guard and sets `RIFFLE_RUN = "on"` in `wrangler.prod.toml`). One run by hand that keeps nothing:
   `gh workflow run feeds-riffle.yml --ref main -f target=production -f upload=false`.
5. `CONFIRM_PROD=bc-fishing-feeds deploy/prod/feeds.sh` from main. Within seven hours `latest.json` in the production bucket names a new weather run.
6. Only once the app that people have names the sources (PR 1607) and says in words that a gauge is below a dam, as in step 5 for staging: `RIFFLE_SHOW = "on"` there by a pull request, and deploy once more. Out again: `"off"` and deploy.

## When something is wrong

- **"RIFFLE has been worse than no change since …":** three days in a row the middle gauge was further from what RIFFLE told the
  morning before than from the flow it started from. By chance once or twice a year. Look at
  the run's summary on GitHub and at `private/feeds/riffle/check.json`; if in doubt set `RIFFLE_SHOW = "off"`.
- **The app lists no RIFFLE though it is switched on:** its forecast is over 30 hours old or its file was refused; the gauge feed is "degraded" and its `held` line says which, on `/status` and in the alert.
- **A run was missed:** nothing to do. The next comes six hours later and reads any missed days first (up to 90; 88 days took 2 minutes).
- **"the state is of …, it must be 1 to 90":** put an older or newer `state.npz` up. The daily backup holds 30 days of them.
- **"only N of 439 gauges":** Water Office answers badly. The worker starts the run once more two hours later.
- **"no U.S. weather run after … is out yet":** the run of 06 UTC is late. The next start finds it.
- **"level of …: N hours are left out":** the gauge sent a number far outside its record. Nothing to do.
- **"knows no ice":** the `bundle.zip` is the one from before T2195. Put the newer one up; the state stays.
- **A gauge is `unsure`:** it has sent nothing for more than 3 days (its flow today is told from like gauges, rain and melt), or the model knows it only roughly. After
  90 days it is left out.
- **`dam` in `without`, or "no warnings below dams":** the trees for dams could not be used (`dams.zip` is missing or of another list, or `shared.npz` was not made). The forecast
  is good; the gauges below dams show no warning and no range until the next run that has them. 25 of them never show a forecast: nobody can tell there what the dam does.
- **The step "the gauges below dams" is red:** nothing was kept, and the last forecast stays. Its message names what is wrong with `gauges.json` or with RIFFLE's file.
- **"RIFFLE ran without …"** (told once a month for each): a stand-in was used. `hrdps` is Canada's 2.5 km forecast (then the U.S. one alone), `final rain <day>` the
  final rain analysis (then the early one), `temperature <day>` a U.S. analysis (then the forecast 6 hours before it). Any other missing input stops the run.
- **"RIFFLE ran without dam"** (T2183): the step that warns of releases failed. Gauges below dams still say that they are below one, with no warning and no range.
  The chance behind a warning is only in the private file, never in what an app reads: many releases come on days called quiet, so a low one is not "no rise".
- **A river's high-water line, the model or the list of gauges changed:** a new bundle, and a state made with it. Never one without the other: the run refuses a state
  made with another bundle. It tells them apart by
  the version in the bundle's `about.json`, so every new bundle needs a new one. The exception is a bundle whose tables of water and gauges are the same and that only learned
  more beside them, as with ice (T2195, `"ice"` in `about.json`): it keeps its version, and the state goes on with it. Put it up before the code that needs it is merged; the code before it reads it too.
