/** (T1423) The store-shots build resolves the phone's spot parts; any other build leaves Metro's resolution alone. */
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

// @ts-expect-error -- plain CommonJS, read by Metro's config (no types)
import { spotPartsResolver, storeShots } from "../apps/mobile/spot-parts.js";

const ROOT = resolve(__dirname, "..");
const NATIVE = resolve(ROOT, "packages/ui-native/src/spotParts.native.ts");

describe("spot-parts.js (T1423)", () => {
  it("only EXPO_PUBLIC_STORE_SHOTS=1 is a store-shots build", () => {
    expect(storeShots({ EXPO_PUBLIC_STORE_SHOTS: "1" })).toBe(true);
    for (const v of [undefined, "", "0", "true"]) expect(storeShots({ EXPO_PUBLIC_STORE_SHOTS: v })).toBe(false);
  });
  it("`spotParts` (either relative form) is the phone's file; every other request goes to the wrapped resolver", () => {
    const prior = vi.fn(() => ({ type: "sourceFile", filePath: "/other.ts" }));
    const r = spotPartsResolver(prior, ROOT);
    expect(r({}, "./spotParts", "web")).toEqual({ type: "sourceFile", filePath: NATIVE });
    expect(r({}, "../spotParts", "web")).toEqual({ type: "sourceFile", filePath: NATIVE });
    expect(r({}, "./spotsApp", "web")).toEqual({ type: "sourceFile", filePath: resolve(ROOT, "apps/mobile/src/spotsApp.native.ts") });
    expect(prior).not.toHaveBeenCalled();
    expect(r({}, "./spotParts.web", "web")).toEqual({ type: "sourceFile", filePath: "/other.ts" });
    expect(r({}, "./SpotsScreen", "web")).toEqual({ type: "sourceFile", filePath: "/other.ts" });
    expect(prior).toHaveBeenCalledTimes(2);
  });
  it("with no wrapped resolver it uses Metro's own (ctx.resolveRequest)", () => {
    const own = vi.fn(() => "metro");
    expect(spotPartsResolver(undefined, ROOT)({ resolveRequest: own }, "react", "web")).toBe("metro");
    expect(own).toHaveBeenCalledTimes(1);
  });
  it("metro.config.js installs it only for a store-shots build", () => {
    const load = (env: string | undefined) => {
      const old = process.env.EXPO_PUBLIC_STORE_SHOTS;
      if (env === undefined) delete process.env.EXPO_PUBLIC_STORE_SHOTS; else process.env.EXPO_PUBLIC_STORE_SHOTS = env;
      try {
        const p = require.resolve("../apps/mobile/metro.config.js");
        delete require.cache[p];
        return require(p).resolver.resolveRequest as ((c: unknown, n: string, p: string) => unknown) | undefined;
      } finally { if (old === undefined) delete process.env.EXPO_PUBLIC_STORE_SHOTS; else process.env.EXPO_PUBLIC_STORE_SHOTS = old; }
    };
    expect(load("1")?.({}, "./spotParts", "web")).toEqual({ type: "sourceFile", filePath: NATIVE });
    expect(load(undefined)).toBeNull();      // Expo's default config sets none: left alone
  });
});
