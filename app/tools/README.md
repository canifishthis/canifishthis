# app/tools: gates, builders, walks and the ticket tools

Node scripts and their tests for the app workspace, run from `app/`. Every top-level `.mjs` is named below (else
`pipeline/tests/test_readmes_name_every_tool.py` fails); a "one-off (ran for Tnnn)" tool has no caller, kept for reuse.

## Gates (a `pnpm` name in parentheses means `pnpm check` runs it; the rest are named where they run)
| tool | what |
|---|---|
| `check-boundaries.mjs` | enforces `layers.json`: which package may import which (`pnpm boundaries`) |
| `check-colours.mjs` | every colour lives in the token set (`pnpm colours`) |
| `check-deps.mjs` | every top-level dependency has a one-line reason in `deps.md` (`pnpm deps`) |
| `check-no-render-throw.mjs` | no `throw` in a render path (`pnpm no-render-throw`) |
| `check-pair-types.mjs` | a web file or a phone file that does not fit the types of their shared `.d.ts` (`pnpm pair-types`) |
| `check-load-once.mjs` | a promise kept by hand where `loadOnce` of `@app/core` keeps it, a failure never (`pnpm load-once`) |
| `phone-code.sh` | compiles `apps/mobile/modules` (Kotlin, Swift, C) alone; app-ci.yml runs it when they change |
| `check-platform.mjs` | the mechanically detectable "works on one platform only" faults (`pnpm platform`) |
| `check-promises.mjs` | no floating promises in app source (`pnpm promises`) |
| `check-ui.mjs` | the UI contract (UI-SPEC section 7): per-file counts of what it refuses, a ratchet that only goes down (`pnpm ui`; allowances in `ui-contract.allow.json`) |
| `check-style.mjs` | `style.json` is generated, never hand-edited, and no app defines layers (inside `pnpm style`) |
| `mapbox-style-check.mjs` | (T1155, Mac only, never CI) the Mapbox build's looks against Mapbox's own style validator, installed outside the repo |
| `check-test-anchors.mjs` | a test stands on data it builds, a fixture or the release under test (`pnpm anchors`) |
| `check-tickets.mjs` | the ticket ledger and the docs guard (`pnpm tickets`; AGENTS W49); runs `check-size.mjs` |
| `check-size.mjs` | the docs size budgets, with their exception maps (run by `check-tickets.mjs`) |
| `check-commits.mjs` | Conventional Commits: the commit-msg hook, `before_push.py`, docs-ci (config: `commitlint.config.mjs`) |
| `vitest-shards.mjs` | every test file runs in exactly one of CI's vitest shards; `--write-times` writes `vitest-times.json` from CI's leg reports |
| `vitest-time-sequencer.mjs` | (T1493) cuts CI's vitest legs by measured time (`vitest-times.json`), longest file first to the least-loaded leg |
| `vitest-rpc-rerun.mjs` | the whole vitest suite, run once more only when every test passed and the one error was the worker RPC timeout (T1493 step 1) |
| `quarantine.mjs` | `open`: opens the ticket a flaky test is quarantined under (`ledger.mjs --claim`); refuses guard 14's tests (T1493 step 1) |
| `check-built-plist.mjs` | the built `Info.plist` declares what the app config declares (the TestFlight build runs it) |
| `check-store-pages.mjs` | the store-button flags match the public store pages (by hand, needs the network: `pnpm store-pages`) |
| `r8-report.mjs` | R8's scores for an Android release build (`deploy/staging/build-apk.sh` runs it) |
| `merged-manifest-check.mjs` | fails when the merged release manifest has a foreground-service permission or type (`build-apk.sh` runs it; T1549) |
| `bundle-engine.mjs` | (T1411, T1433) a phone bundle carries the phone map (Mapbox) and none of the web map's files, from its source maps (CI's bundles job) |

## Builders: `X` checks, `X:build` writes (each `X` is in `pnpm check`)
| tool | what |
|---|---|
| `build-style.mjs` | `layers.source.json` + tokens + themes to `style.json` (`style`, `style:build`) |
| `build-spinner.mjs` | the loading fish baked into a sprite strip (`spinner`, `spinner:build`, `spinner:view`) |
| `build-notices.mjs` | the open-source list and licence texts from the lockfile (`notices`, `notices:build`) |
| `build-coho.mjs` | the coho loader's sprite sheets (`coho`, `coho:build`) |
| `build-adipose.mjs` | the "hatchery or wild?" sheet's two drawings (`adipose`, `adipose:build`) |
| `build-switch-fish.mjs` | the map switch's two painted fish, cut from the originals by `switch_fish_cut.py` (`switch-fish`, `switch-fish:build`) |
| `build-splash.mjs` | the native splash and the web's opening picture (`splash`, `splash:build`) |
| `emit-fish.mjs` | the fish manifest, written twice (`fish`, `fish:build`) |

## Other builders and emitters (no `X` / `X:build` pair)
| tool | what |
|---|---|
| `build-seo.mjs` | the static SEO site: water pages and share cards (`pnpm seo`) |
| `build-icons.mjs` | the app icons from the one chosen mark |
| `build-play-graphics.mjs` | the Google Play feature graphic, 1024x500 |
| `emit-fflate-worker.mjs` | the rules worker's copy of fflate, as a generated string |
| `emit-fish-thumbs.mjs` | the fish thumbnails, made from the fish pictures |
| `emit-web-fonts.mjs` | the water pages' fonts as WOFF2, from the app's TTF files |
| `web-icons.mjs` | the site's PNG icons for Google Search and the touch icon |
| `web-shell.mjs` | the coho's first frame inside the web export's `index.html` |
| `sourcemaps.mjs` | keeps each build's source maps under `data/sourcemaps/` (git-ignored) |

## Dev servers and housekeeping
| tool | what |
|---|---|
| `serve-tiles.mjs` | `pnpm tiles`: the local tiles, release and feeds for the dev app, with range requests |
| `clean.mjs` | `pnpm clean`: delete every workspace `dist/` |
| `ledger.mjs` | the ticket ledger, number claims, archive and the owner-asks page (its header lists its commands) |
| `part-end-proof.mjs` | the part-end proof: a new part end on a fixture water fails exactly one test (a test and the anchors scanner name it) |

## Store tools
| tool | what |
|---|---|
| `store-shots.mjs` | the store listing's pictures from the web app, in one command (`store-shots/`, `store-shots.json`) |
| `play-shots.mjs` | the Google Play and App Store screenshots in headless Chrome (store-shots drives it) |

## Measurement, walks and screenshots (need Chrome and the running app)
| tool | what |
|---|---|
| `chrome-run.mjs` | the one way a tool starts headless Chrome: its Chrome and temporary profile go away with the run, however it ends |
| `smoke-staging.mjs` | the staging smoke test after every staging deploy |
| `smoke-rulebook.mjs` | the smoke's rule-book step, split out so it is testable without a browser |
| `smoke-missing.mjs` | the one file the smoke accepts as missing (the stocking list), by name, and only as a 404; and a release file the app cancelled itself, only when the same file then came in whole |
| `request-walk.mjs` | what a web visitor fetches, moment by moment, checked against `request-walk.pin.json` |
| `map-tap.mjs` | shared tap targets for the tools that tap the map on a first view |
| `first-tap-slow.mjs` | the time from one first map tap to its water card on a throttled line (T1266) |
| `regs-census.mjs` | the palette census on the rendered Regulations page (layer D, manual, by hand; `docs/app-integration/tests.md`) |
| `regs-walk.mjs` | every golden state of the Regulations page, light and dark, with no console error |
| `basemap-shots.mjs` | the basemap render gate: does a rebuilt basemap look like the one it replaces |
| `water-frame-measure.mjs`, `wide-measure.mjs` | lay pages out in headless Chrome for the layout tests; a test starts them |
| `bad-net.mjs` | the bad-connection harness (1-2 bars, flaky); `request-walk.mjs` imports it |
| `a11y-walk.mjs` | axe and keyboard walk of every scene (one-off, ran for T243) |
| `label-shots.mjs` | what names the map draws, and are any outside BC (one-off, ran for T299) |
| `state-paint-proof.mjs` | the T1365 browser proof: a mode switch on a feature-state paint crashes MapLibre with the old write and not with `keepStateful` (headless Chrome, maplibre-gl) |
| `spot-shots.mjs` | a saved spot's page with and without photos (one-off, ran for T284) |
| `small-0121-a-shots.mjs` | the web app's More, tour card, gauge card, forecast row and badge at 360 and 1280 wide (one-off, ran for T1485-T1487, T1499) |
| `prefetch-measure.mjs` | the background prefetch's tap-to-regulations time (one-off, ran for T253) |
| `updates-e2e.mjs` | the update scenarios on the staging test channel (one-off, ran for T251) |

Folders: `testbed/` (the Android emulator test bed, its own README), `seo/` (the SEO site's code; `build-seo.mjs`),
`regs-recut/` (`sync.mjs` re-cuts the golden fixtures),
`regs-web/` (browser drivers for the regs page), `fish-loader/`, `fish-sprite/`, `fish-sources/` (art builders),
`perfetto/` (`pinch.py`, the zoom-pinch trace reader), `store-shots/`, `store-video/`.
Also here: `one-*.test.ts` (this exists exactly once), the other `*.test.ts` (vitest suites for the tools and
cross-cutting source scans), and shared config: `versioning.json`, `commits-contract.json`, `commitlint.config.mjs`,
`render-setup.ts`. A gate goes in `check:fast`; a generated file gets a `--check` there too (AGENTS 31).
