// Monorepo wiring. Without this, Metro watches only apps/mobile and a change in
// packages/ui-native does not trigger a reload — which looks exactly like a broken
// component and wastes an afternoon.
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../.."); // app/

// (T1154) the phone map's engine, one per build (map-engine.js: EXPO_PUBLIC_MAP_ENGINE, unset = maplibre): an engine this
// app does not have stops every bundle here (web, Android, iOS), named, never a fallback to maplibre
const engines = require("./map-engine");
const engine = engines.mapEngine();

// (T251) the app's version, build number, commit and build day, inlined into the bundle as EXPO_PUBLIC_* (version-stamp.js)
require("./version-stamp").stampVersion(projectRoot);
// (T1252) the web map's GL worker, copied into public/maplibre-gl-<version>/ (gl-worker.js)
require("./gl-worker").placeGlWorker(projectRoot);

const config = getDefaultConfig(projectRoot);

// 1. Watch the whole workspace so edits in packages/* hot-reload.
config.watchFolders = [workspaceRoot];

// 2. Resolve from the app first, then the workspace root.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// 3. Only those two. Hierarchical lookup would let Metro walk out of app/ and pick up
//    a stray node_modules from the repo root, which is how two Reacts end up in one
//    bundle ("Invalid hook call") — the failure this whole workspace exists to avoid.
config.resolver.disableHierarchicalLookup = true;

// 4. (T1155) another engine's folder: native/engine.ts's `./maplibre` goes to `./<engine>`, and nothing else moves
//    (map-engine.js `engineResolver`). The default engine's build resolves as it always has.
if (engine !== engines.DEFAULT_MAP_ENGINE) config.resolver.resolveRequest = engines.engineResolver(engine, workspaceRoot);

// 5. (T1423) a store-shots web build resolves the phone's spot parts, the shipped web the notice (spot-parts.js)
const spotParts = require("./spot-parts");
if (spotParts.storeShots()) config.resolver.resolveRequest = spotParts.spotPartsResolver(config.resolver.resolveRequest, workspaceRoot);

module.exports = config;
