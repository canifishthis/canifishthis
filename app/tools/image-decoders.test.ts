/**
 * (T1584) React Native's extra GIF and WebP decoders off (plugins/with-image-decoders.js): `expo.gif.enabled=false` and
 * `expo.webp.enabled=false` in the generated gradle.properties, once each, the template's `true` replaced.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error -- plain CommonJS config plugin run by `expo prebuild` (no types)
import plugin from "../apps/mobile/plugins/with-image-decoders.js";

type Prop = { type: string; key?: string; value?: string };

describe("T1584: the extra image decoders off", () => {
  it("the template's true is replaced by false, never duplicated, and the rest is kept", () => {
    const tpl: Prop[] = [{ type: "comment", value: "x" },
      { type: "property", key: "expo.gif.enabled", value: "true" },
      { type: "property", key: "expo.webp.enabled", value: "true" },
      { type: "property", key: "expo.webp.animated", value: "false" }];
    const out: Prop[] = plugin.setDecoders(tpl);
    expect(out.filter((p) => p.key === "expo.gif.enabled" || p.key === "expo.webp.enabled")).toEqual([
      { type: "property", key: "expo.gif.enabled", value: "false" },
      { type: "property", key: "expo.webp.enabled", value: "false" }]);
    expect(out.filter((p) => p.key !== "expo.gif.enabled" && p.key !== "expo.webp.enabled")).toEqual([tpl[0], tpl[3]]);
    expect(plugin.setDecoders(out)).toEqual(out);
  });

  it("is in the app's plugins", () => {
    const app = JSON.parse(readFileSync(resolve(process.cwd(), "apps/mobile/app.json"), "utf8"));
    expect(app.expo.plugins).toContain("./plugins/with-image-decoders");
  });
});
