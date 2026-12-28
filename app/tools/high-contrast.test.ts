/**
 * (T1818) WINDOWS HIGH CONTRAST on the website: `apps/mobile/src/highContrast.css` hands the keys their colours back and boxes the
 * chosen tab. No test browser runs here, so this holds what the sheet leans on: it is loaded by the web app alone, everything in it is
 * inside the mode, its colours are the reader's own, and the parts it names by test id are still called that.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { HIGH_CONTRAST } from "./seo/gauges";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const css = read("apps/mobile/src/highContrast.css").replace(/\/\*[\s\S]*?\*\//g, "").trim();

it("the web app loads it, a phone does not", () => {
  expect(read("apps/mobile/src/App.tsx")).toContain('import "./highContrast";');
  expect(["web", "native"].map((p) => read(`apps/mobile/src/highContrast.${p}.ts`).includes('import "./highContrast.css";'))).toEqual([true, false]);
});

// MUTATION: the sheet only in the app -> a gauge page's bar has no mark, and no choice looks picked
it("(T2052) a gauge's page has it too, for the same parts", () => {
  expect(read("tools/seo/gauges.ts")).toContain("`<style>${HIGH_CONTRAST}</style>` +");
  expect(HIGH_CONTRAST).toBe(css.replace(/\s+/g, " "));
});

it("every rule is inside the mode, so nobody else's screen changes", () => {
  let depth = 0;
  const outside = [...css].filter((c) => { if (c === "{") depth++; const out = depth === 0; if (c === "}") depth--; return out; }).join("").trim();
  expect([outside, depth]).toEqual(["@media (forced-colors: active)", 0]);
});

it("the parts it names are still named so", () => {
  expect([...css.matchAll(/\[data-testid\^="([^"]+)"\]/g)].map((m) => m[1])).toEqual(["swatch-", "water-view-"]);
  expect(read("packages/ui-native/src/Chrome.tsx")).toContain('testID={casing ? "swatch-issue" : "swatch-striped"}');
  expect(read("packages/ui-native/src/Faces.tsx")).toContain("testID={`water-view-${v}`}");
});
