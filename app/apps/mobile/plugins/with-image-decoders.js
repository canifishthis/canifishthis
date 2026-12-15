/**
 * (T1584) REACT NATIVE'S EXTRA IMAGE DECODERS OFF, written into android/gradle.properties at `expo prebuild` (android/ is
 * generated, never edited): `expo.gif.enabled=false` and `expo.webp.enabled=false` (Expo's template writes both true).
 *
 * WHY. They link Fresco's own GIF and WebP decoders into the app (0.82 MB, T1576 N1). The app shows no GIF, and its WebPs
 * (the coho loader's sheets, the adipose art, the fish pictures) are still pictures, which Android decodes itself (every
 * Android the app runs on: static WebP, lossless and with alpha, since Android 4.3). Animated WebP stays off, as the
 * template has it. Checked on n1_pixel_b 2026-12-15 (testbed `t1584-proof`): the coho loader at boot and the fish
 * pictures draw, no decode failure in logcat.
 * Any template value is replaced, never duplicated.
 */
const { withGradleProperties } = require("expo/config-plugins");

/** each key -> the value this app builds with */
const OFF = { "expo.gif.enabled": "false", "expo.webp.enabled": "false" };

/** gradle.properties items with every OFF key set to its value (a template value replaced, never duplicated) */
function setDecoders(items) {
  const out = items.filter((p) => !(p.type === "property" && p.key in OFF));
  for (const [key, value] of Object.entries(OFF)) out.push({ type: "property", key, value });
  return out;
}

module.exports = function withImageDecoders(config) {
  return withGradleProperties(config, (c) => {
    c.modResults = setDecoders(c.modResults);
    return c;
  });
};
Object.assign(module.exports, { setDecoders, OFF });
