/**
 * (T1549) NO FOREGROUND SERVICE IN THE APP'S MANIFEST. Play asks an app that declares a foreground-service permission to
 * say what it uses it for. The app keeps a satellite download going with a user-initiated data transfer job instead
 * (modules/bg-download, CorridorDownloadJob), so it needs none: the `FOREGROUND_SERVICE*` permissions and the services
 * with a `foregroundServiceType` that a library brings in (expo-location's two location services, which the app never
 * starts: it reads the position only while open) are removed from the merged manifest. Applied by `expo prebuild`
 * (android/ is generated, never edited). Run twice it changes nothing more.
 */
const { withAndroidManifest } = require("expo/config-plugins");

const PERMISSIONS = [
  "android.permission.FOREGROUND_SERVICE",
  "android.permission.FOREGROUND_SERVICE_DATA_SYNC",
  "android.permission.FOREGROUND_SERVICE_LOCATION",
];
const SERVICES = [
  "expo.modules.location.services.LocationTaskService",
  "expo.modules.location.next.locationForegroundService.LocationForegroundService",
];
const REMOVE = { "tools:node": "remove" };

/** The manifest with a `tools:node="remove"` line for each foreground-service permission and service, once each. */
function setManifest(manifest) {
  manifest.$ = { ...manifest.$, "xmlns:tools": "http://schemas.android.com/tools" };
  const perms = (manifest["uses-permission"] ?? []).filter((p) => !PERMISSIONS.includes(p.$?.["android:name"]));
  manifest["uses-permission"] = [...perms, ...PERMISSIONS.map((n) => ({ $: { "android:name": n, ...REMOVE } }))];
  // `application` is a list of one; a service of ours (not a removal line) with such a type is a mistake the test names
  const app = manifest.application?.[0];
  if (app) {
    const kept = (app.service ?? []).filter((s) => !SERVICES.includes(s.$?.["android:name"]));
    app.service = [...kept, ...SERVICES.map((n) => ({ $: { "android:name": n, ...REMOVE } }))];
  }
  return manifest;
}

module.exports = function withNoForegroundServices(config) {
  return withAndroidManifest(config, (c) => {
    c.modResults.manifest = setManifest(c.modResults.manifest);
    return c;
  });
};
module.exports.setManifest = setManifest;
module.exports.PERMISSIONS = PERMISSIONS;
module.exports.SERVICES = SERVICES;
