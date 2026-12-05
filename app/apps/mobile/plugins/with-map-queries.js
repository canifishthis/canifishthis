/**
 * (T1423) Android 11+ hides other apps from an app unless the manifest says what it asks about. "Directions" opens a
 * `geo:` link and Android lists the map apps that answer it (its own "Open with"), so the manifest names that one
 * intent: VIEW of the `geo` scheme. Applied by `expo prebuild` (android/ is generated, never edited). An existing
 * identical entry is left alone (prebuild runs twice).
 */
const { withAndroidManifest } = require("expo/config-plugins");

// the scheme comes from the one table of map apps (packages/core/src/mapApps.json)
const { android: { scheme: SCHEME } } = require("../../../packages/core/src/mapApps.json");
const GEO = { action: [{ $: { "android:name": "android.intent.action.VIEW" } }], data: [{ $: { "android:scheme": SCHEME } }] };

/** The manifest with the VIEW query for the table's Android scheme (`geo`) added once. */
function setManifest(manifest) {
  const queries = manifest.queries ?? [];
  const has = queries.some((q) => (q.intent ?? []).some((i) => i.data?.some((d) => d.$?.["android:scheme"] === SCHEME)));
  return has ? manifest : { ...manifest, queries: [...queries, { intent: [GEO] }] };
}

module.exports = function withMapQueries(config) {
  return withAndroidManifest(config, (c) => {
    c.modResults.manifest = setManifest(c.modResults.manifest);
    return c;
  });
};
module.exports.setManifest = setManifest;
