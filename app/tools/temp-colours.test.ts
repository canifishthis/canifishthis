/**
 * THE SIX WATER-TEMPERATURE COLOURS, TOLD APART (T2151, owner 2026-12-29: "C: 6 steps, weather map colours").
 *
 * Under Conditions, Temp, a river wears the step its own gauge reads and every other water the ungauged grey. So this holds every two steps
 * apart, and every step off that grey, in all three themes, as the WORST of normal vision and protan / deutan / tritan (Vienot 1999 and Machado
 * 2009): as tokens (the gauge's dot, the key's swatch) and as thin lines over the theme's grounds (the river). Over satellite
 * the steps are a set of their own (`color.imagery.temp.*`), held the same way over the photograph's grounds, and to a contrast on dark forest: the
 * drawn map's dark purple is as dark as it. And each drawn step off body ink. The floors are what the shipped shades reach, rounded down to 0.5: they may move only to something at least as distinct.
 *
 * UNDER THE 20 the statuses are held to, on purpose: six hues in order do not reach it for every reader. A river's step is also written on its
 * gauge's dot, in degrees, so the colour is never the only way to read it.
 *
 * NEAR SOME STATUSES, never one's own colour: a weather scale's red, orange and blue are near closed, own and base whatever the shade (until T2151
 * cool and critical WERE open and closed). The temperature map draws no status WATER (packages/ui/src/mapModes.ts), but it does draw the LAND
 * hatches: "under 5" is near the permit hatch's purple and "20 and over" near the closed one's red, and there a line is told from a hatch by
 * its form. The `status` floors below are only what the picked colours reach.
 */
import { describe, expect, it } from "vitest";
import { TEMP_STEPS, tempStepToken } from "@app/core";
import { onImageryTokens } from "../packages/map/src/style";
import { resolveTheme } from "@app/map";
import { deltaE, MODELS, parseHex, worstSeparation } from "./cvd";

/** `~` for the hash, as in status-colours-distinct.test.ts: measured grounds, never paint. */
const de = (x: string[]) => x.map((c) => c.replace("~", "#"));
const COVER = { light: de(["~d9cecc", "~b0caa8"]), dark: de(["~372e2f", "~221e1e", "~31353f"]), cvd: de(["~d9cecc", "~b0caa8"]) };
const SATELLITE = de(["~28290d", "~353b1a", "~1c1a0b", "~61512c", "~2A333B", "~e6e8ea"]);
/** Mean coverage of a thin line's pixels (status-colours-distinct.test.ts `LINE`). */
const LINE = 0.6;
type Theme = keyof typeof COVER;
const THEMES = Object.keys(COVER) as Theme[];

/** WCAG contrast of a satellite step on conifer forest, at least. The drawn light set's purple is 1.0 there, its red 1.6. */
const FOREST = de(["~353b1a"])[0]!, FOREST_FLOOR = 1.8;
/** `step`: any two steps; `none`: a step against the ungauged grey; `ink`: a step against body ink; `status`: against any status, normal vision. */
const FLOOR: Record<Theme, Record<string, number>> = {
  light: { stepToken: 13.5, stepLine: 8.5, stepSat: 11, noneToken: 17, noneLine: 9.5, noneSat: 11.5, ink: 9.5, status: 7.5 },
  dark:  { stepToken: 11.5, stepLine: 10, stepSat: 8.5, noneToken: 20.5, noneLine: 11, noneSat: 9, ink: 5, status: 6.5 },
  cvd:   { stepToken: 14.5, stepLine: 9, stepSat: 8, noneToken: 15.5, noneLine: 9.5, noneSat: 9.5, ink: 10.5, status: 2.5 },
};

const over = (c: string, ground: string) => {
  const [f, g] = [parseHex(c), parseHex(ground)];
  return `#${f.map((v, i) => Math.round(v * LINE + g[i]! * (1 - LINE)).toString(16).padStart(2, "0")).join("")}`;
};
const worst = (a: string, b: string) => worstSeparation(a, b, MODELS).dE;
const drawn = (a: string, b: string, grounds: string[]) => Math.min(...grounds.map((g) => worst(over(a, g), over(b, g))));

const luminance = (hex: string) => {
  const [r, g, b] = parseHex(hex).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** Every floor these tokens break, one sentence each; empty = the colours pass. Pure, so the pins below can run it on worse ones. */
function failures(th: Theme, t: Record<string, unknown>): string[] {
  const out: string[] = [], f = FLOOR[th], c = (k: string) => t[k] as string;
  const grounds = [...COVER[th], c("color.ui.basemap.ground"), c("color.ui.basemap.water")];
  const hold = (what: string, d: number, floor: number) => { if (d < floor) out.push(`${th}: ${what} ${d.toFixed(1)} < ${floor}`); };
  const pair = (what: string, a: string, b: string, k: string) => {
    hold(`${what} as tokens`, worst(a, b), f[`${k}Token`]!);
    hold(`${what} as lines`, drawn(a, b, grounds), f[`${k}Line`]!);
  };
  const steps = TEMP_STEPS.map(([s]) => [s, c(tempStepToken(s))] as const);
  steps.forEach(([s, hex], i) => {
    for (const [s2, hex2] of steps.slice(i + 1)) pair(`${s} vs ${s2}`, hex, hex2, "step");
    pair(`${s} vs ungauged`, hex, c("color.water.ungauged"), "none");
    hold(`${s} vs ink`, worst(hex, c("color.ui.ink")), f.ink!);
    for (const k of Object.keys(t).filter((x) => /^color\.status\.(closed|own|base|restricted|open|no_access)$/.test(x)))
      hold(`${s} vs ${k}`, deltaE(hex, c(k)), f.status!);
  });
  const sat = onImageryTokens(t as never) as Record<string, string>, photo = TEMP_STEPS.map(([s]) => [s, sat[tempStepToken(s)]!] as const);
  photo.forEach(([s, hex], i) => {
    for (const [s2, hex2] of photo.slice(i + 1)) hold(`${s} vs ${s2} over satellite`, drawn(hex, hex2, SATELLITE), f.stepSat!);
    hold(`${s} vs ungauged over satellite`, drawn(hex, sat["color.water.ungauged"]!, SATELLITE), f.noneSat!);
    hold(`${s} on forest`, contrast(hex, FOREST), FOREST_FLOOR);
  });
  return out;
}

describe("the water-temperature colours (T2151)", () => {
  for (const th of THEMES)
    it(`keep every two steps apart, and each off the grey, ink and the statuses — ${th}`, () => {
      expect(failures(th, resolveTheme(th))).toEqual([]);
    });

  it("fail when a step is a status's own colour, its neighbour's, or the grey (mutation pin)", () => {
    for (const th of THEMES) {
      const t = resolveTheme(th) as Record<string, string>;
      const f = (hex: string) => failures(th, { ...t, "color.temp.t4": hex }).join("\n");
      expect(f(t["color.status.restricted"]!)).toContain("t4 vs color.status.restricted 0.0");
      expect(f(t["color.temp.t3"]!)).toContain("t3 vs t4 as tokens 0.0");
      expect(f(t["color.water.ungauged"]!)).toContain("t4 vs ungauged as lines 0.0");
      const drawnOnes = Object.fromEntries(TEMP_STEPS.map(([s]) => [`color.imagery.temp.${s}`, t[`color.temp.${s}`]!]));
      if (th !== "dark") expect(failures(th, { ...t, ...drawnOnes }).join("\n")).toContain("t1 on forest");
    }
  });
});
