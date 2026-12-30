/**
 * (T2127) A link tapped while the app's task stands becomes the activity's link, marked as tapped: what `plugins/with-new-links.js` writes
 * into Expo's own MainActivity, the name it shares with `modules/start-link`, and app.json applying it.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error -- plain CommonJS run by `expo prebuild` (no types)
import { addNewLinks, TAPPED } from "../apps/mobile/plugins/with-new-links.js";

const APP = resolve(__dirname, "..");
/** the MainActivity `expo prebuild` starts from */
const template = () => execFileSync("tar", ["xzOf", resolve(APP, "node_modules/expo/template.tgz"), "package/android/app/src/main/java/com/helloworld/MainActivity.kt"], { encoding: "utf8" });

describe("with-new-links (T2127)", () => {
  it("adds the method to Expo's template once, and stops at a template it does not know", () => {
    const once = addNewLinks(template()) as string;
    expect(once).toContain("class MainActivity : ReactActivity() {\n\n  // (T2127) plugins/with-new-links.js\n  override fun onNewIntent(intent: android.content.Intent) {");
    expect(once.match(/setIntent\(intent\)/g)).toHaveLength(1);
    expect(addNewLinks(once)).toBe(once);
    expect(() => addNewLinks("class MainActivity : AppCompatActivity() {\n")).toThrow(/not the template/);
  });
  it("the module reads the mark the plugin writes, and app.json applies the plugin", () => {
    const kt = readFileSync(resolve(APP, "apps/mobile/modules/start-link/android/src/main/java/ca/canifishthis/startlink/StartLinkModule.kt"), "utf8");
    expect(kt).toContain(`const val TAPPED = "${TAPPED}"`);
    expect(JSON.parse(readFileSync(resolve(APP, "apps/mobile/app.json"), "utf8")).expo.plugins).toContain("./plugins/with-new-links");
  });
});
