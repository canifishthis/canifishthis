// (T1433) THE DEPLOY'S BUNDLE BUILDS. vitest.config.ts resolves `.web.ts` first (the tests reach @app/core's index, whose
// map imagery is a platform pair); wrangler's esbuild does not, and has no setting for it. So src/index.ts is bundled here
// the way `wrangler deploy` bundles it (esbuild, esm, the workerd conditions, cloudflare:/node: left out): a src import of a
// platform pair (core's index included) fails this test, not the deploy.
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const esbuild = createRequire(import.meta.url)("esbuild") as typeof import("esbuild");

const deploy = (entry: string) => esbuild.build({
  entryPoints: [new URL(entry, import.meta.url).pathname], bundle: true, write: false, format: "esm", target: "es2022",
  conditions: ["workerd", "worker", "browser"], mainFields: ["browser", "module", "main"],
  external: ["cloudflare:*", "node:*"], logLevel: "silent", metafile: true,
});

describe("the worker bundles as wrangler deploys it", () => {
  it("src/index.ts bundles with esbuild's own resolve order (no .web.ts first)", async () => {
    const r = await deploy("../src/index.ts");
    expect(r.errors).toEqual([]);
    expect(Object.keys(r.metafile!.inputs).some((f) => f.endsWith("src/index.ts"))).toBe(true);
  });

  it("a platform pair fails that bundle: core's index cannot be reached from the worker", async () => {
    await expect(deploy("../../../packages/core/src/index.ts")).rejects.toThrow(/engine-imagery/);
  });
});
