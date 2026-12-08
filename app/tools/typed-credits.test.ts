/**
 * (T1466) NO CREDIT TYPED BY HAND: the gauge and weather credits are composed once, in core's `menu/sources.ts`
 * (`GAUGE_CREDIT`, `WEATHER_CREDIT`), from the source registry (`sources.generated.ts`, pipeline/common/sources.py).
 * The gauges source's attribution (@app/map gaugeDots.ts) and the spot's weather line (@app/data spots/weather.ts)
 * read them; no other app file types a credit's words or a registry publisher's name in a string.
 *
 * Walked: app/packages/{name}/src and app/apps/mobile/src, .ts/.tsx, string literals only (comments stripped), test
 * files excepted.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { GAUGE_CREDIT, WEATHER_CREDIT } from "../packages/core/src/menu/sources";
import { CREDITS } from "../packages/core/src/sources.generated";
import { OPEN_METEO_ATTRIBUTION } from "../packages/data/src/spots/weather";
import { gaugeSource } from "../packages/map/src/gaugeDots";

const APP = fileURLToPath(new URL("..", import.meta.url));
/** The registry (generated) and the one file that composes the credits from it. */
const OWNERS = ["packages/core/src/sources.generated.ts", "packages/core/src/menu/sources.ts"];
/** The credits' lead words, and the two publishers' names as the registry spells them. */
const TYPED = ["Hydrometric data", "Weather from", "Weather data by", CREDITS.hydat.from, CREDITS.weather.from];

const stripComments = (code: string): string =>
  code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

function offences(code: string): string[] {
  const lits = stripComments(code).match(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g) ?? [];
  return lits.flatMap((l) => TYPED.filter((t) => l.includes(t)));
}

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    if (["node_modules", "dist", "android", "ios"].includes(f) || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !/\.d\.ts$/.test(f)) out.push(p);
  }
  return out;
}

const ROOTS = [...readdirSync(join(APP, "packages")).map((p) => `packages/${p}/src`), "apps/mobile/src"]
  .filter((r) => { try { return statSync(join(APP, r)).isDirectory(); } catch { return false; } });

describe("no credit typed by hand (T1466)", () => {
  it("the two credits read the registry's words, whole", () => {
    expect(GAUGE_CREDIT).toBe("Hydrometric data: Environment and Climate Change Canada");
    expect(WEATHER_CREDIT).toBe("Weather from Open-Meteo.com (CC BY 4.0)");
  });

  it("the gauges source and the spot's weather line use them", () => {
    expect(gaugeSource('{"type":"FeatureCollection","features":[]}').attribution).toBe(GAUGE_CREDIT);
    expect(OPEN_METEO_ATTRIBUTION).toBe(WEATHER_CREDIT);
  });

  it("no app file outside the registry and menu/sources.ts types a credit's words in a string", () => {
    const hits = ROOTS.flatMap((r) => walk(join(APP, r)))
      .map((p) => [relative(APP, p), p] as const)
      .filter(([r]) => !OWNERS.includes(r))
      .flatMap(([r, p]) => offences(readFileSync(p, "utf8")).map((n) => `${r}: "${n}"`));
    expect(hits).toEqual([]);
  });

  it("the walk reads the right tree (the composing file does hold the words)", () => {
    expect(offences(readFileSync(join(APP, OWNERS[1]), "utf8"))).toEqual(
      expect.arrayContaining(["Hydrometric data", "Weather from"]));
  });
});
