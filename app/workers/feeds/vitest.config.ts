import { defineConfig } from "vitest/config";
// (T764) globalSetup: the run's own temp folder, removed when the run ends (app/tools/test-tmp.ts)
// (T1433) `.web.ts` first, as the app's own vitest config and the SEO runner resolve: the tests reach @app/core's index,
// whose map imagery is a platform pair (core/src/engine-imagery/index.web.ts / index.native.ts); a worker is not a phone
export default defineConfig({ test: { include: ["test/**/*.test.ts"], environment: "node", testTimeout: 120_000,
                                      globalSetup: ["../../tools/test-tmp.ts"] },
                              resolve: { extensions: [".web.ts", ".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json"] } });
