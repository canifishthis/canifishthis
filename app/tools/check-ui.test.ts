/**
 * THE UI CONTRACT GATE (T1395): `tools/check-ui.mjs` is the scanner, `pnpm ui` the gate.
 *
 * A scanner that finds nothing proves nothing, so each rule U1-U10 has a case it must catch and a case it must pass, and
 * the ratchet (a count may only go down) is held by `compare` / `updateAllow`. The last test holds the workspace itself:
 * every file is at its allowance in `tools/ui-contract.allow.json`, so a new offence or an unrecorded clean-up fails here too.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// A plain .mjs gate (it runs under node as `pnpm ui`), imported for its functions.
import { DASH_DATA, RULES, compare, countsOf, findUi, isUiSource, scan, updateAllow } from "./check-ui.mjs";

type Hit = { rule: string; line: number; text: string };
const UI = "packages/ui-native/src/Thing.tsx";
const rules = (src: string, path = UI): string[] => [...new Set((findUi(src, path) as Hit[]).map((h) => h.rule))];
const has = (src: string, rule: string, path = UI) => rules(src, path).includes(rule);

describe("each rule catches its offence and passes its clean form", () => {
  it.each([
    ["U1", `<Icon name="next" size={18} />`, `<Icon name="next" size={20} />`],
    ["U2", `<Path strokeWidth={1.5} />`, `<Path stroke="x" />`],
    ["U3", `{ paddingVertical: 10 }`, `{ paddingVertical: SPACE.s3, gap: 8, marginTop: 0 }`],
    ["U4", `{ ...TYPE.body, fontSize: 13 }`, `{ ...TYPE.body, color: "x" }`],
    ["U5", `<Text numberOfLines={1}>{w}</Text>`, `<Text {...LABEL_PROPS}>{w}</Text>`],
    ["U6", `{ borderStyle: "dashed" }`, `{ borderStyle: "solid" }`],
    ["U7", `<Text>{"Flows into X ›"}</Text>`, `<Icon name="next" size={20} />`],
    ["U8", `<LegendStrip palette={p}>{x}</LegendStrip>`, `<KeyBody palette={p} groups={g} theme={t} />`],
    ["U9", `<Pressable onPress={go}>\n<Text>x</Text>\n</Pressable>`, `<Pressable {...hitProps} onPress={go}>\n</Pressable>`],
    ["U10", `{ position: "absolute", right: 14 }`, `{ position: "absolute", right: MAP_EDGE }`],
  ])("%s", (rule, bad, good) => {
    // U5 and U8 are about key files; the rest read any file.
    const path = rule === "U5" ? "packages/ui-native/src/shell/ChangeKey.tsx" : UI;
    expect(has(bad, rule, path)).toBe(true);
    expect(has(good, rule, path)).toBe(false);
  });

  it("U1 reads a multi-line Icon and ignores a computed size", () => {
    expect(has(`<Icon\n  name="x"\n  size={22}\n/>`, "U1")).toBe(true);
    expect(has(`<Icon name="x" size={RAIL_ICON} />`, "U1")).toBe(false);
  });
  it("U3 refuses a negative margin and a computed value is left to the type system", () => {
    expect(has(`{ marginTop: -4 }`, "U3")).toBe(true);
    expect(has(`{ padding: SPACE.s2 * 2 }`, "U3")).toBe(false);
  });
  it("U3: 1, 2 and 6 are for Badge.tsx only", () => {
    const src = `{ paddingVertical: 2, paddingHorizontal: 6 }`;
    expect(has(src, "U3")).toBe(true);
    expect(has(src, "U3", "packages/ui-native/src/Badge.tsx")).toBe(false);
  });
  it("U4: a literal fontSize is fine in type.ts; TYPE.pill and TYPE.chip only in Badge.tsx", () => {
    expect(has(`{ fontSize: 15 }`, "U4", "packages/ui-native/src/type.ts")).toBe(false);
    expect(has(`style={TYPE.pill}`, "U4")).toBe(true);
    expect(has(`style={TYPE.chip}`, "U4")).toBe(true);
    expect(has(`style={TYPE.pill}`, "U4", "packages/ui-native/src/Badge.tsx")).toBe(false);
  });
  it("U5 is quiet outside key and legend files, and fontSize from LEGEND_TEXT passes", () => {
    expect(has(`<Text numberOfLines={1}>x</Text>`, "U5")).toBe(false);
    expect(has(`{ ...TYPE.legend, fontSize: LEGEND_TEXT }`, "U5", "packages/ui-native/src/shell/MapKey.tsx")).toBe(false);
    expect(has(`{ fontSize: 12 }`, "U5", "packages/ui-native/src/shell/DepthBandKey.tsx")).toBe(true);
  });
  it("U6 allows the data dashes by file name (UI-SPEC 6.4)", () => {
    expect([...DASH_DATA].sort()).toEqual(["ConditionsKey.tsx", "DepthBandKey.tsx", "DonorMap.tsx", "ForecastRow.tsx", "RulesFoot.tsx"]);
    expect(has(`{ borderStyle: "dashed" }`, "U6", "packages/ui-native/src/shell/ForecastRow.tsx")).toBe(false);
    expect(has(`{ borderStyle: "dashed" }`, "U6", "packages/ui-native/src/WaterMapView.tsx")).toBe(true);
  });
  it("U7: a lone > string, a glyph as JSX text, and round() on a swatch; Math.round is not a swatch", () => {
    expect(has(`<Text>{">"}</Text>`, "U7")).toBe(true);
    expect(has(`<Text>▼</Text>`, "U7")).toBe(true);
    expect(has(`<Text style={s}>›</Text>`, "U7")).toBe(true);
    expect(has(`<View testID="swatch" style={{ borderRadius: round(10) }} />`, "U7")).toBe(true);
    expect(has(`const n = Math.round(width / 2); // swatch`, "U7")).toBe(false);
    expect(has(`const a = b > c ? "x" : "y";`, "U7")).toBe(false);
  });
  it("U8: MapKey.tsx is the one key surface; an import line is not a second surface", () => {
    expect(has(`<LegendStrip palette={p} />`, "U8", "packages/ui-native/src/shell/MapKey.tsx")).toBe(false);
    expect(has(`import { LegendStrip } from "../Chrome";`, "U8")).toBe(false);
    expect(has(`function FloatingKeyCard() {}`, "U8")).toBe(true);
  });
  it("U9: minHeight 44 or MIN_HIT satisfies it", () => {
    expect(has(`<Pressable style={{ minHeight: 44 }} onPress={go} />`, "U9")).toBe(false);
    expect(has(`<Pressable style={{ minHeight: MIN_HIT }} onPress={go} />`, "U9")).toBe(false);
  });
  it("a comment's history is not an offence", () => {
    expect(rules(`// paddingVertical: 10, fontSize: 13\n/* <Icon size={18} /> */`)).toEqual([]);
  });
  it("every rule has a one-line fix hint, and test files are not source", () => {
    expect(Object.keys(RULES)).toEqual(["U1", "U2", "U3", "U4", "U5", "U6", "U7", "U8", "U9", "U10"]);
    expect(isUiSource("packages/ui-native/src/Chip.tsx")).toBe(true);
    expect(isUiSource("packages/ui-native/src/Chip.test.tsx")).toBe(false);
    expect(isUiSource("packages/map/src/Map.d.ts")).toBe(false);
  });
});

describe("the ratchet only goes down", () => {
  const allow = { files: { "a.tsx": { U3: { count: 3, reason: "r" } } } };
  const reasons = { U1: "r1", U3: "r3", U4: "r4" };

  it("passes at the allowance", () => {
    expect(compare(allow, { "a.tsx": { U3: 3 } })).toEqual({ over: [], under: [] });
  });
  it("fails above it, and a file or rule with no entry has an allowance of 0", () => {
    expect(compare(allow, { "a.tsx": { U3: 4 } }).over).toEqual([{ file: "a.tsx", rule: "U3", have: 4, allowed: 3 }]);
    expect(compare(allow, { "a.tsx": { U3: 3, U4: 1 }, "b.tsx": { U1: 1 } }).over.map((o: { file: string; rule: string }) => o.file + o.rule))
      .toEqual(["a.tsxU4", "b.tsxU1"]);
  });
  it("fails below it, so the clean-up is written down", () => {
    expect(compare(allow, { "a.tsx": { U3: 2 } }).under).toEqual([{ file: "a.tsx", rule: "U3", have: 2, allowed: 3 }]);
    expect(compare(allow, {}).under).toHaveLength(1);
  });
  it("--update refuses a raise", () => {
    const res = updateAllow(allow, { "a.tsx": { U3: 4 } }, reasons);
    expect(res.error).toEqual(["a.tsx U3: 4 > 3"]);
    expect(res.allow).toBeUndefined();
    expect(updateAllow(allow, { "b.tsx": { U1: 1 } }, reasons).error).toEqual(["b.tsx U1: 1 > 0"]);
  });
  it("--update accepts a drop, keeps the reason, and removes an entry that reached 0", () => {
    const dropped = updateAllow(allow, { "a.tsx": { U3: 1 } }, reasons);
    expect(dropped.allow.files["a.tsx"].U3).toEqual({ count: 1, reason: "r" });
    expect(updateAllow(allow, {}, reasons).allow.files).toEqual({});
  });
  it("--update fills an empty allow file once (the first run) with each rule's reason", () => {
    const first = updateAllow({ files: {} }, { "a.tsx": { U3: 2, U1: 1 } }, reasons);
    expect(first.allow.files["a.tsx"]).toEqual({ U1: { count: 1, reason: "r1" }, U3: { count: 2, reason: "r3" } });
  });
  it("counts hits per file and rule", () => {
    expect(countsOf([{ file: "a", rule: "U3" }, { file: "a", rule: "U3" }, { file: "b", rule: "U1" }])).toEqual({ a: { U3: 2 }, b: { U1: 1 } });
  });
});

describe("the workspace", () => {
  it("is at its allowance in ui-contract.allow.json, and every entry has a reason", () => {
    const allow = JSON.parse(readFileSync(new URL("./ui-contract.allow.json", import.meta.url), "utf8"));
    const { over, under } = compare(allow, countsOf(scan()));
    expect({ over, under }).toEqual({ over: [], under: [] });
    for (const rulesOf of Object.values(allow.files) as Record<string, { reason?: string }>[])
      for (const e of Object.values(rulesOf)) expect(e.reason).toBeTruthy();
  });
});
