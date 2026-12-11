/**
 * (T251) THE VERSION STAMP — run by metro.config.js when Metro starts (the dev server, `expo export`, an EAS build's
 * bundling), before any file is transformed, so babel-preset-expo inlines the values like any `EXPO_PUBLIC_*`:
 *
 *   EXPO_PUBLIC_APP_VERSION       app.json `expo.version` — THE semver (package.json repeats it; a test holds them equal)
 *   EXPO_PUBLIC_APP_BUILD_NUMBER_ANDROID  app.json `android.versionCode`
 *   EXPO_PUBLIC_APP_BUILD_NUMBER_IOS      app.json `ios.buildNumber` (T1101: the iPhone's own number. The two agree in git, but
 *                                 build-ios-testflight.sh sets the iPhone's in the build worktree only, so a build's
 *                                 number is what ITS platform ships (CFBundleVersion), never the other's; src/config.ts
 *                                 picks at run time with `Platform.select`)
 *   EXPO_PUBLIC_GIT_SHA           EAS's `EAS_BUILD_GIT_COMMIT_HASH`, else `git rev-parse HEAD`; unset outside a checkout
 *   EXPO_PUBLIC_BUILD_DATE        today (UTC), the day the bundle was made
 *   EXPO_PUBLIC_APP_RC            (T1493 step 8) the release candidate, `v0.12.0-rc.3`: `make rc` sets it, else the
 *                                 `v*-rc.*` tag at HEAD, else empty (a build that is no rc)
 *   EXPO_PUBLIC_DATA_RID          (T1493 step 8) the data release the build shipped with, `r-…`: `make rc` sets it, else
 *                                 the `data/r-*` tag at HEAD, else empty
 *
 * A value already in the environment wins (a CI pins its own). `@app/core` `resolveAppVersion` reads them at run time.
 * Plain CommonJS: Metro's config is loaded by Node before any TypeScript exists.
 */
const { execSync } = require("node:child_process");

function gitSha(cwd) {
  try { return execSync("git rev-parse HEAD", { cwd, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); }
  catch { return ""; }
}

/** The tags at HEAD (`git tag --points-at HEAD`), one per line; "" outside a checkout. */
function gitTagsAtHead(cwd) {
  try { return execSync("git tag --points-at HEAD", { cwd, stdio: ["ignore", "pipe", "ignore"] }).toString(); }
  catch { return ""; }
}

/** (T1493 step 8) the newest tag in `tags` (text, one per line) matching `re`, its capture 1; "" when none. */
function tagAt(tags, re) {
  const got = tags.split("\n").map((t) => re.exec(t.trim())).filter(Boolean).map((m) => m[1]);
  return got.sort((a, b) => a.localeCompare(b, "en", { numeric: true })).pop() || "";
}

/** The stamp's variables for `app` (app.json's `expo`), given the environment and a way to read the commit (and the
 * tags at HEAD, for the rc and the data release). */
function versionStamp(app, env, readSha, today = new Date(), readTags = () => "") {
  let tags = null;
  const at = (re) => tagAt(tags ??= readTags(), re);
  return {
    EXPO_PUBLIC_APP_VERSION: env.EXPO_PUBLIC_APP_VERSION || app.version,
    EXPO_PUBLIC_APP_BUILD_NUMBER_ANDROID: env.EXPO_PUBLIC_APP_BUILD_NUMBER_ANDROID || String(app.android?.versionCode ?? ""),
    EXPO_PUBLIC_APP_BUILD_NUMBER_IOS: env.EXPO_PUBLIC_APP_BUILD_NUMBER_IOS || String(app.ios?.buildNumber ?? ""),
    EXPO_PUBLIC_GIT_SHA: env.EXPO_PUBLIC_GIT_SHA || env.EAS_BUILD_GIT_COMMIT_HASH || readSha(),
    EXPO_PUBLIC_BUILD_DATE: env.EXPO_PUBLIC_BUILD_DATE || today.toISOString().slice(0, 10),
    EXPO_PUBLIC_APP_RC: env.EXPO_PUBLIC_APP_RC || at(/^(v\d+\.\d+\.\d+-rc\.\d+)$/),
    EXPO_PUBLIC_DATA_RID: env.EXPO_PUBLIC_DATA_RID || at(/^data\/(r-[0-9a-f]+)$/),
  };
}

/** Set the stamp on `process.env` (Metro's transform workers inherit it). */
function stampVersion(projectRoot) {
  const app = require("./app.json").expo;
  const s = versionStamp(app, process.env, () => gitSha(projectRoot), new Date(), () => gitTagsAtHead(projectRoot));
  for (const [k, v] of Object.entries(s)) if (v) process.env[k] = v;
  return s;
}

module.exports = { versionStamp, stampVersion };
