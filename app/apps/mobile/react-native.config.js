// (T1155) ONE MAP SDK LINKED PER BUILD. Autolinking (Expo's, for Gradle's settings and the Podfile) reads this when it
// runs, with the build's environment: the engine EXPO_PUBLIC_MAP_ENGINE names keeps its SDK, every other engine's SDK is
// switched off on both platforms (`platforms: { android: null, ios: null }`), so its native code is neither compiled nor
// shipped. An engine this app does not have stops autolinking, named (map-engine.js). Its JS never reaches the bundle
// either: only the engine's own folder imports it, and Metro picks that folder (metro.config.js).
const { mapEngine, unlinkedSdks } = require("./map-engine");

module.exports = { dependencies: unlinkedSdks(mapEngine()) };
