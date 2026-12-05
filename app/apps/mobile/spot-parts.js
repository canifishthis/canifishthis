/**
 * (T1423) SPOTS ARE NOT ON THE SHIPPED WEB. `spotParts.web.tsx` (the "Get the app" notice) is what Metro's `.web` extension
 * picks; the phone and the store-shots web build (EXPO_PUBLIC_STORE_SHOTS=1, tools/store-shots.mjs, which photographs the
 * phone's spots) need `spotParts.native.ts` and `spotsApp.native.ts`. This is the resolver metro.config.js installs for a store-shots build: by file,
 * at bundle time, no flag in the app. Anything else is the resolver it wraps, unchanged. Plain CommonJS (Metro's config).
 */
const path = require("node:path");

/** Is this a store-shots build? Only the exact value "1" (the one the build script sets). */
const storeShots = (env = process.env) => env.EXPO_PUBLIC_STORE_SHOTS === "1";

/** `prior`: the resolver in place (or undefined: Metro's own, `ctx.resolveRequest`). Returns the resolver to install. */
function spotPartsResolver(prior, workspaceRoot) {
  // the two switches: the Shell's spot screens (ui-native `spotParts`) and the app's spots state (apps/mobile `spotsApp`)
  const phone = [
    [/(^|\/)spotParts$/, path.resolve(workspaceRoot, "packages/ui-native/src/spotParts.native.ts")],
    [/(^|\/)spotsApp$/, path.resolve(workspaceRoot, "apps/mobile/src/spotsApp.native.ts")],
  ];
  return (ctx, name, platform) => {
    const hit = phone.find(([re]) => re.test(name));
    return hit ? { type: "sourceFile", filePath: hit[1] } : (prior ?? ctx.resolveRequest)(ctx, name, platform);
  };
}

module.exports = { storeShots, spotPartsResolver };
