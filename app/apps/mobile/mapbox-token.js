/**
 * (T1155, T1433) THE PHONE MAP'S MAPBOX PUBLIC TOKEN. Every phone build is Mapbox (T1433, owner 2026-12-05: MapLibre stays
 * the web's only), so every phone build needs it: `expo prebuild` writes it into the generated native project
 * (`plugins/with-mapbox-trial.js`), where the SDK reads it. It is never printed, never put in the Expo config (Expo embeds
 * that config in the app), never in the JS bundle, never committed (android/ and ios/ are generated).
 * Plain CommonJS: Expo's config plugins and the build scripts (`node -e`) load it before any TypeScript exists.
 */
const { readFileSync, existsSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");

/**
 * NOT `EXPO_PUBLIC_*`: Expo copies every `EXPO_PUBLIC_*` variable into a development bundle whether code reads it or
 * not (`@expo/metro-config` environmentVariableSerializerPlugin), so the token would reach the JS (T1155 review).
 */
const TOKEN_VAR = "MAPBOX_PUBLIC_TOKEN";
/** Where the Mac keeps the token (T1155's token plan, beside the store keys): the token alone, one line. */
const tokenFile = (home) => join(home, ".canifishthis", "mapbox-token");

/**
 * THE PUBLIC TOKEN: `MAPBOX_PUBLIC_TOKEN` from the environment (CI: the secret of that name), else
 * `~/.canifishthis/mapbox-token`; both missing STOPS the build, named (W46). Only a public token (`pk.`) is taken: a
 * secret one (`sk.`) would ship inside the app. No message here holds the token, and it is never written back into the
 * environment (where Metro, in the same process, could pass it on).
 */
function mapboxToken(env = process.env, home = homedir()) {
  let raw = env[TOKEN_VAR];
  let from = TOKEN_VAR;
  if (raw === undefined) {
    const file = tokenFile(home);
    if (!existsSync(file)) {
      throw new Error(`a phone build needs the Mapbox public token: set ${TOKEN_VAR} `
        + `or write it to ${file} (the token alone, one line; T1155's token plan)`);
    }
    raw = readFileSync(file, "utf8");
    from = file;
  }
  const token = raw.trim();
  if (!token) throw new Error(`the Mapbox token in ${from} is empty (T1155)`);
  if (/\s/.test(token)) throw new Error(`the Mapbox token in ${from} is not one line (T1155: the token alone)`);
  if (!token.startsWith("pk.")) {
    throw new Error(`the Mapbox token in ${from} is not a public token ("pk."): a secret token would ship inside the app `
      + "(T1155)");
  }
  return token;
}

module.exports = { TOKEN_VAR, mapboxToken };
