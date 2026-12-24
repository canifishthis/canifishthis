/**
 * (T1756) THE APP RUNS LEFT TO RIGHT ON EVERY PHONE. Applied by `expo prebuild` (android/ is generated, never edited).
 *
 * Expo's template sets `android:supportsRtl="true"`. React Native then turns the whole layout round when the phone's first
 * language runs right to left (Persian, Arabic, Hebrew, Urdu), while the app's words stay English. Bars, charts and the
 * touch positions on them are not turned with it, so the months of the calendar ran backwards over a bar that did not:
 * a closed month read as open. Nothing in the app is written for right to left, so the manifest says so: with "false",
 * React Native's `I18nUtil.isRTL` and Android's own views both stay left to right, from the first start.
 *
 * `tools:replace`: a library whose own manifest says "true" would otherwise stop the build at the manifest merge.
 * An iPhone needs nothing: it turns only an app that itself lists a right-to-left language, and this one lists none.
 */
const { withAndroidManifest, AndroidConfig } = require("expo/config-plugins");

const RTL = "android:supportsRtl", REPLACE = "tools:replace";

/** The manifest with right-to-left off, and that line kept over any library's. */
function setManifest(root) {
  const { manifest } = AndroidConfig.Manifest.ensureToolsAvailable(root);
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow({ manifest });
  const kept = (app.$[REPLACE] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  app.$[RTL] = "false";
  app.$[REPLACE] = [...new Set([...kept, RTL])].join(",");
  return { manifest };
}

module.exports = function withLeftToRight(config) {
  return withAndroidManifest(config, (c) => { c.modResults = setManifest(c.modResults); return c; });
};
module.exports.setManifest = setManifest;
