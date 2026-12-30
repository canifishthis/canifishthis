/**
 * (T2127) A LINK TAPPED WHILE THE APP'S TASK STANDS IS THE ACTIVITY'S LINK. Applied by `expo prebuild` (android/ is generated, never edited).
 *
 * Android gives such a link to `MainActivity.onNewIntent`. With the app's code running, React Native hands it to JS. But when Android had
 * ended the app in the background, the screen is made again with the task's FIRST link, and the tapped one comes before any code of ours
 * runs: it was lost, and the old link opened. Kept as the activity's own link it is what `Linking.getInitialURL` reads; marked, it is told
 * apart from a link the system hands out again (`modules/start-link`).
 */
const { withMainActivity } = require("expo/config-plugins");

/** the same name in modules/start-link's StartLinkModule.kt */
const TAPPED = "ca.canifishthis.TAPPED";
const CODE = `
  // (T2127) plugins/with-new-links.js
  override fun onNewIntent(intent: android.content.Intent) {
    if (intent.action == android.content.Intent.ACTION_VIEW && intent.data != null) {
      intent.putExtra("${TAPPED}", true)
      setIntent(intent)
    }
    super.onNewIntent(intent)
  }
`;
const CLASS = /class MainActivity : ReactActivity\(\) \{\n/;

/** MainActivity.kt with the method, once. A template it does not know stops the build. */
function addNewLinks(src) {
  if (src.includes("plugins/with-new-links.js")) return src;
  if (!CLASS.test(src) || /fun onNewIntent/.test(src)) throw new Error("with-new-links: MainActivity.kt is not the template this plugin knows");
  return src.replace(CLASS, (m) => m + CODE);
}

module.exports = function withNewLinks(config) {
  return withMainActivity(config, (c) => {
    if (c.modResults.language !== "kt") throw new Error("with-new-links: MainActivity is not Kotlin");
    c.modResults.contents = addNewLinks(c.modResults.contents);
    return c;
  });
};
module.exports.addNewLinks = addNewLinks;
module.exports.TAPPED = TAPPED;
