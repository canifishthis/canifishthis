import { configDefaults, defineConfig } from "vitest/config";

/**
 * Two projects, because the packages have different needs and one global environment
 * would be wrong for both.
 *
 * The alias is what makes `@app/ui-native` testable at all: its components import
 * `react-native`, which has no DOM. react-native-web IS the mobile-web target, so pointing
 * at it here exercises the tree a browser actually runs — not a stub of it. Native-only
 * behaviour remains unproven by tests, which is a known gap rather than a covered one.
 */
import { availableParallelism, loadavg } from "node:os";
import { fileURLToPath } from "node:url";
import TimeSequencer from "./tools/vitest-time-sequencer.mjs";

/**
 * (T80 item 6) Every test runs in BC time, whatever the machine's zone: the date/time tests (a spot's "at 09:00", the
 * donor's "Mon 9") were written on a Mac in America/Vancouver and failed on CI's UTC runner. Set here, before the test
 * workers start, so each inherits it.
 */
process.env.TZ = "America/Vancouver";

/**
 * (T1493 B1) THE WORKER CAP: 2 on CI; locally a third of the cores, fewer when the machine is busy (the cores minus the
 * 1-minute load average, at least 2: the rule the push hook already used, `scripts/before_push.py` vitest_workers, now every
 * local run's). vitest's own VITEST_MAX_FORKS / VITEST_MAX_THREADS still win over this for one run.
 */
function workers(): number {
  if (process.env.CI) return 2;
  const cores = availableParallelism();
  return Math.min(Math.max(2, Math.floor(cores / 3)), Math.max(2, Math.floor(cores - loadavg()[0]!)));
}

const pkg = (name: string, entry = "src/index.ts") =>
  fileURLToPath(new URL(`packages/${name}/${entry}`, import.meta.url));

/**
 * Workspace packages are resolved to SOURCE, not through the node_modules symlink.
 *
 * `main` is `./src/index.ts`, and vitest treats anything reached through node_modules as
 * external — so Node got raw TypeScript and choked on the first `typeof` in a type
 * position. Pointing at the file directly puts them through the same transform as our own
 * code, and has the side benefit that a stale `dist/` can never be picked up instead.
 */
const alias = [
  // (T1423) the tests draw the PHONE's spots (as `drawPhoneScreensOnWeb` does for the store shots); the shipped web's
  // `spotParts.web.tsx` is imported by name in `spotParts.web.test.tsx` and `tools/spots-off-web.test.ts`
  { find: /^\.\/spotsApp$/, replacement: fileURLToPath(new URL("apps/mobile/src/spotsApp.native.ts", import.meta.url)) },
  { find: /^(\.\/|\.\.\/)spotParts$/, replacement: fileURLToPath(new URL("packages/ui-native/src/spotParts.native.ts", import.meta.url)) },
  // (T1791) an iOS / Android pair has no web side to find: the tests of notify.native.ts get the iPhone's (and mock it)
  { find: /^\.\/pushToken$/, replacement: fileURLToPath(new URL("apps/mobile/src/pushToken.ios.ts", import.meta.url)) },
  { find: /^react-native$/, replacement: "react-native-web" },
  // react-native-svg's default entry is the NATIVE implementation; the browser one is the
  // `.web.js` sibling. Metro and webpack pick it by platform extension, so the package
  // relies on that and never declares a `browser` field. Name the entry here, and let
  // `resolve.extensions` below do the same job for everything it goes on to import.
  { find: /^react-native-svg$/,
    replacement: fileURLToPath(new URL(
      "node_modules/react-native-svg/lib/module/ReactNativeSVG.web.js", import.meta.url)) },
  // (T250) RN 0.87+ dropped `@react-native/assets-registry`; react-native-svg's web build still imports it. Expo's Metro
  // resolver hands the web bundle `react-native-web/asset-registry` for it (withMetroMultiPlatform), so the tests do too.
  { find: /^@react-native\/assets-registry\/registry(\.js)?$/, replacement: "react-native-web/asset-registry" },
  // G1: the ES-module build, not `main` (CommonJS, whose `require("react-native")` no alias reaches). Its `.web.js`
  // siblings are picked by `extensions` below, as Metro picks them for mobile web.
  { find: /^react-native-gesture-handler\/jest-utils$/,
    replacement: fileURLToPath(new URL(
      "node_modules/react-native-gesture-handler/lib/module/jestUtils/index.js", import.meta.url)) },
  { find: /^react-native-gesture-handler$/,
    replacement: fileURLToPath(new URL(
      "node_modules/react-native-gesture-handler/lib/module/index.js", import.meta.url)) },
  // T12: the test-only subpath, ABOVE @app/core (a string alias matches the prefix, so "@app/core" would take it first).
  { find: "@app/core/regs/testing", replacement: pkg("core", "src/regs/testing/index.ts") },
  // (T1411) the satellite corridors: a phone's only, never the package index (`tools/corridors-web.test.ts`)
  { find: "@app/core/corridors", replacement: pkg("core", "src/corridors.ts") },
  { find: "@app/core/corridor-save", replacement: pkg("core", "src/corridorSave.ts") },
  { find: "@app/core/corridor-download", replacement: pkg("core", "src/corridorDownload.ts") },
  { find: "@app/core/corridor-ground", replacement: pkg("core", "src/corridorGround.ts") },
  { find: "@app/core/corridor-notice-words", replacement: pkg("core", "src/corridorNoticeWords.ts") },
  // (T1572) the shared spot link's three small modules, for the site's /spot/ page script: core's whole index would be 126 KB of it
  { find: "@app/core/spot-link", replacement: pkg("core", "src/spotLink.ts") },
  { find: "@app/core/store-links", replacement: pkg("core", "src/storeLinks.ts") },
  { find: "@app/core/join-test", replacement: pkg("core", "src/joinTest.ts") },
  { find: "@app/core", replacement: pkg("core") },
  { find: "@app/data/fixture", replacement: pkg("data", "src/fixture.ts") },
  // Subpath exports need their own alias: vitest resolves through these, not through the
  // package's `exports` map, so a new subpath is invisible until it is named here.
  { find: "@app/data/spots", replacement: pkg("data", "src/spots/index.ts") },
  { find: "@app/data/sql/node", replacement: pkg("data", "src/sql/drivers/node.ts") },
  { find: "@app/data/release/node", replacement: pkg("data", "src/sql/drivers/releaseDir.ts") },
  { find: "@app/data/release/platform", replacement: pkg("data", "src/release/drivers/platform.ts") },
  { find: "@app/data/release/storage", replacement: pkg("data", "src/release/drivers/storageEntry.ts") },
  { find: "@app/data/release", replacement: pkg("data", "src/release/index.ts") },
  { find: "@app/data/regs/place", replacement: pkg("data", "src/regs/place.ts") },
  { find: "@app/data/regs", replacement: pkg("data", "src/regs/index.ts") },
  { find: "@app/data", replacement: pkg("data") },
  { find: "@app/ui/searchPart", replacement: pkg("ui", "src/searchPart.ts") },
  { find: "@app/ui/place", replacement: pkg("ui", "src/place.ts") },
  { find: "@app/ui/reachMap", replacement: pkg("ui", "src/reachMap.ts") },
  { find: "@app/ui", replacement: pkg("ui") },
  { find: "@app/map/colours", replacement: pkg("map", "src/colours.ts") },
  { find: "@app/map/info-marks", replacement: pkg("map", "src/info-marks.ts") },
  { find: "@app/map/geometry", replacement: pkg("map", "src/geometry.ts") },
  // (T1411) a water's lines for its satellite corridor: a phone's only
  { find: "@app/map/corridors", replacement: pkg("map", "src/native/corridorLines.ts") },
  { find: "@app/map/corridor-packs", replacement: pkg("map", "src/native/mapbox/corridorPacks.ts") },
  { find: "@app/map/corridor-picture", replacement: pkg("map", "src/native/mapbox/CorridorPicture.tsx") },
  { find: "@app/map/back-exclusion", replacement: pkg("map", "src/native/mapbox/BackExclusion.tsx") },
  { find: "@app/map", replacement: pkg("map") },
  { find: "@app/ui-native", replacement: pkg("ui-native") },
  // (T1433) `expo` cannot load under vitest; the phone style's tile server is faked (tools/fake-expo.ts)
  { find: /^expo$/, replacement: fileURLToPath(new URL("tools/fake-expo.ts", import.meta.url)) },
];

/**
 * Workspace packages resolve through node_modules symlinks to raw TypeScript (`main` is
 * `./src/index.ts`). Vitest treats anything under node_modules as external and hands it
 * to Node unprocessed, which chokes on the first `typeof` in a type position. Inlining
 * them means the same transform pipeline that handles our own files handles theirs.
 */
const inline = [
  /^@app\//,
  // react-native-svg ships untranspiled sources for the native entry point, so Node sees
  // TypeScript when vitest treats it as external. It is our only third-party renderer
  // dependency, so inlining it is cheap and precise.
  "react-native-web",
  "react-native-svg",
  // G1: react-native-gesture-handler imports `react-native`; inlined so the alias above hands it react-native-web
  // and `.web.js` resolution picks its DOM implementation — the one mobile web runs.
  "react-native-gesture-handler",
];

/**
 * (T1493 step 1) THE SLOW TIER: the `slow` project, files named `*.slow.test.{ts,tsx}` (the six system-text sweeps, 70-163 s
 * each, and the T1042 year of descriptions). Out of `logic` and `render`, whose tests fail past 60 s (tools/test-time-cap.ts).
 * A plain `pnpm run test` still runs all three projects; CI is to run it as a job of its own, `--project slow`.
 */
const SLOW = "**/*.slow.test.{ts,tsx}";

/**
 * `.web.js` FIRST — this is platform-extension resolution, the thing every react-native-web
 * bundler does and vite does not.
 *
 * react-native-svg ships `elements.js` (native) beside `elements.web.js` (DOM) and imports
 * `'./elements'` with no extension, trusting the bundler to pick. Without this, vite takes
 * the native file, which imports react-native's Flow-typed internals and fails to parse —
 * an error a hundred modules away from the actual cause.
 */
const extensions = [".web.tsx", ".web.ts", ".web.jsx", ".web.js",
                    ".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json"];

export default defineConfig({
  test: {
    // (T764) the run's own temp folder, removed when the run ends: tests make temp folders and do not remove them
    globalSetup: ["./tools/test-tmp.ts"],
    // (2026-11-18) ON CI, TWO WORKERS. GitHub's runner has 4 vCPUs and vitest's default is cpus-1 = 3 workers; with the
    // render project's jsdom suites the main process fell behind and a worker's report to it timed out ("[vitest-worker]:
    // Timeout calling onTaskUpdate", an unhandled error that fails the job with every test passed): app CI on
    // d6cbad35d run 1 and 1d45799a7. Fewer workers leave the main process room.
    // (T1041, 2026-11-23) LAPTOPS TOO: HALF THE CORES. The default (cores - 1 = 17 here) did the same on this Mac whenever
    // other lanes' jobs shared it: the whole suite exited 1 with every test passed (L21, L22, L23; reproduced with 16
    // CPU hogs beside it, load average 62). Half leaves the main process and the machine room; a real failure, and any
    // other unhandled error, still fails the run.
    // (T1493 B1, 2026-12-09) A THIRD OF THE CORES, FEWER UNDER LOAD (`workers` above), so gates run side by side. Half each
    // (9 + 9 on this 18-core Mac) reproduced the same "Timeout calling onTaskUpdate" with all 10,906 tests passed in one of
    // two whole suites run at once; a third passed both alone, but two full gates beside other lanes' gates (load 85-116)
    // still starved a main process and timed a 40 s test out: the cap follows the load, as the push hook's did.
    maxWorkers: workers(),
    // (T1493 lane A) CI's `--shard=i/N` legs are cut by measured time (tools/vitest-times.json), not by file count:
    // tools/vitest-time-sequencer.mjs. Only the shard cut changes; a run without --shard is untouched
    sequence: { sequencer: TimeSequencer },
    projects: [
      {
        // 30 s, not vitest's 5: the regs parity suites walk all 134 golden states over the live release in one test,
        // ~1-3 s alone and past 5 s when the machine is busy (several worktree checks at once) — a timeout there is
        // load, not a regression. A hung test still fails, just later.
        test: { name: "logic", environment: "node", server: { deps: { inline } }, testTimeout: 30_000,
                include: ["packages/core/**/*.test.ts", "packages/data/**/*.test.ts",
                          "packages/ui/**/*.test.ts", "packages/map/**/*.test.ts",
                          "conformance/**/*.test.ts", "tools/**/*.test.ts"],
                exclude: [...configDefaults.exclude, SLOW], setupFiles: ["./tools/test-time-cap.ts"] },
        resolve: { alias, extensions },
      },
      {
        // (T1493 B1) 30 s, as the logic tier (vitest's 5 s timed a palette test out at 5108 ms under a gate's load, T1300 E);
        // a test over 60 s outside the slow tier is its own fault (audit2.md), not the machine's
        test: { name: "render", environment: "jsdom", server: { deps: { inline } }, testTimeout: 30_000,
                setupFiles: ["./tools/render-setup.ts", "./tools/test-time-cap.ts"],
                exclude: [...configDefaults.exclude, SLOW],
                // @app/ui is arithmetic and runs in node, EXCEPT its hooks: a hook has to be
                // mounted to be proved, and the one bug that reached a browser was a render
                // loop no unit test could see.
                include: ["packages/ui-native/**/*.test.{ts,tsx}",
                          "packages/ui/**/*.render.test.tsx",
                          // N2: both map adapters, mounted over their SDKs mocked at the module boundary
                          "packages/map/**/*.render.test.tsx",
                          // back, everywhere: the app's own wiring (systemBack.native / .web) driving the real Shell
                          "apps/mobile/**/*.test.{ts,tsx}"] },
        resolve: { alias, extensions },
      },
      {
        // (T1493 step 1) the slow tier: no 60 s cap; each file sets its own environment (the sweeps are jsdom + Chrome)
        test: { name: "slow", environment: "node", server: { deps: { inline } }, testTimeout: 30_000,
                include: ["tools/" + SLOW] },
        resolve: { alias, extensions },
      },
    ],
  },
});
