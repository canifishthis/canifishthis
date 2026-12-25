// @vitest-environment jsdom
/**
 * T1201 — THE FIXED-SIZE LABELS AT A LARGER SYSTEM TEXT SIZE: the map rail's Trout / Salmon switch ("SALMON" wrapped to
 * "SALMO" / "N") and the bottom bar's four tabs ("CONDITIONS" cut), laid out in Chrome at 320, 360 and 412 wide and at the OS
 * text sizes 1, 1.15 and 1.3. Same method as `regs-text-scale.test.ts`: this file's `react-native` Text does what a phone
 * does (size and line height × min(the OS scale, the Text's own cap)), react-native-web's DOM is laid out by headless
 * Chrome (`wide-measure.mjs`). One rule (type.ts header, "labels in fixed-size controls"): such a label is one line, whole,
 * at every scale; a control grows before its label shrinks.
 *
 * T1201_SHOTS=<dir>: also save each laid-out strip as a PNG there (pictures for the owner, not part of the gate).
 */
import "./render-setup.ts";
import { createElement as h, forwardRef } from "react";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const SCALE = vi.hoisted(() => ({ v: 1 }));
/** (T1211 review) the window width components read (`useWindowDimensions`): jsdom's is 0, so a page is drawn for the width it is laid out at */
const WIN = vi.hoisted(() => ({ w: 1024 }));
vi.mock("react-native", async (importOriginal) => {
  const rn = await importOriginal<typeof import("react-native")>();
  type P = React.ComponentProps<typeof rn.Text>;
  const Text = forwardRef<unknown, P>(function Text(p, ref) {
    const m = p.allowFontScaling === false ? 1 : Math.min(SCALE.v, p.maxFontSizeMultiplier ?? Infinity);
    const flat = (rn.StyleSheet.flatten(p.style) ?? {}) as { fontSize?: number; lineHeight?: number };
    const scaled = m === 1 ? p.style : [p.style, {
      ...(flat.fontSize != null ? { fontSize: flat.fontSize * m } : {}),
      ...(flat.lineHeight != null ? { lineHeight: flat.lineHeight * m } : {}),
    }];
    return h(rn.Text as never, { ...p, ref, style: scaled });
  });
  return { ...rn, Text, useWindowDimensions: () => ({ width: WIN.w, height: 915, scale: 1, fontScale: SCALE.v }) };
});
const { PixelRatio, View } = await import("react-native");
vi.spyOn(PixelRatio, "getFontScale").mockImplementation(() => SCALE.v);
const { snapshot } = await import("./wide-snapshot");
const { LIGHT } = await import("../packages/ui-native/src/theme");
const { TabBar } = await import("../packages/ui-native/src/TabBar");
const { MapRail } = await import("../packages/ui-native/src/MapRail");
const { RegsLayerStrip } = await import("../packages/ui-native/src/shell/RegsLayerStrip");
const { FootLine } = await import("../packages/ui-native/src/shell/FootLine");
const { TABS } = await import("../packages/ui-native/src/TabBar");
const { MapKeyChip } = await import("../packages/ui-native/src/shell/MapKey");
const { MapLegend } = await import("../packages/ui-native/src/shell/MapLegend");
const { MAP_KEY, runsKey, SALMON_WORDS, CONDITIONS_PICKER, CONDITIONS_WORDS } = await import("@app/core");
const { CornerStrip, MAP_CELL } = await import("../packages/ui-native/src/CornerStrip");
const { CardPicker } = await import("../packages/ui-native/src/CardPicker");
const { ChartControls } = await import("../packages/ui-native/src/ChartControls");
const { horizonChips } = await import("@app/ui");
const { MapCredits } = await import("../packages/map/src/MapCredits");
const { mapChrome, footRow } = await import("../packages/map/src/index");
const { printedCreditWeb } = await import("../packages/map/src/credits");
const { MIN_HIT } = await import("../packages/ui-native/src/regs/hit");
const { ForecastRow, keySlotHeight } = await import("../packages/ui-native/src/shell/ForecastRow");
const { forecastRowVM } = await import("@app/core");
const { FOOT_EDGE } = await import("../packages/ui-native/src/shell/FootLine");
const { Badge, BadgeRow } = await import("../packages/ui-native/src/Badge");
const { LegendRow, Swatch } = await import("../packages/ui-native/src/Legend");
const { MapKeyCard, RAIL_CLEAR } = await import("../packages/ui-native/src/shell/MapKey");
const { ConditionsKeyGroups } = await import("../packages/ui-native/src/shell/ConditionsKey");
const { RunsKeyGroups } = await import("../packages/ui-native/src/shell/InfoKey");
const { BAND_SHORT_ORDER, bandShort, CHANGE_LEGEND, LEVEL_RING_KEY, MOVE_KEY_WORDS, TEMP_LEGEND } = await import("@app/core");

/** every text-holding leaf: its words, how many lines it drew, whether it is cut (ellipsis or hidden overflow), its width and its cell's */
const MEASURE = `(() => {
  const out = [];
  for (const e of document.querySelectorAll('body *')) {
    if (e.children.length || !(e.textContent ?? '').trim()) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), lh = parseFloat(s.lineHeight) || r.height;
    let cell = e.parentElement;
    const cr = cell.getBoundingClientRect();
    out.push({ t: e.textContent.trim(), lines: Math.round(r.height / lh), cut: e.scrollWidth > e.clientWidth + 0.5,
               w: Math.round(r.width * 10) / 10, cellW: Math.round((cr.width - parseFloat(getComputedStyle(cell).paddingLeft) - parseFloat(getComputedStyle(cell).paddingRight)) * 10) / 10, size: parseFloat(s.fontSize) });
  }
  return JSON.stringify({ labels: out });
})()`;

const dir = mkdtempSync(join(tmpdir(), "t1201-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, "measure.js"), MEASURE);

type Label = { t: string; lines: number; cut: boolean; w: number; cellW: number; size: number };
const CARD_SPANS = [["72h", CONDITIONS_WORDS.spanShort["72h"]], ["week", CONDITIONS_WORDS.spanShort.week], ["year", CONDITIONS_WORDS.spanShort.year]] as const;
const SCALES = [1, 1.15, 1.3] as const;
const WIDTHS = [320, 360, 412] as const;

function laidOut(which: "tabs" | "switch" | "rail" | "key" | "conditions" | "card"): Record<string, Label[]> {
  const jobs: { page: string; size: [number, number]; measure: string; shot?: string }[] = [];
  const keys: string[] = [];
  for (const scale of SCALES) for (const w of WIDTHS) {
    SCALE.v = scale;
    const col = { regsLayer: "standard" as const, setRegsLayer() {} };
    render(which === "key"
      // (T1211) the floating Map key's chip at the map's foot (T1189: a cell of the floating line)
      ? h(View, { style: { flex: 1, justifyContent: "flex-end" } }, h(FootLine, { palette: LIGHT }, h(MapKeyChip, { palette: LIGHT, open: false, onToggle() {} })))
      : which === "conditions"
      // (T1401) the Conditions picker in the floating line: Flow | Level | Temp | Change
      ? h(View, { style: { flex: 1, justifyContent: "flex-end" } }, h(FootLine, { palette: LIGHT }, h(MapKeyChip, { palette: LIGHT, open: false, onToggle() {} }),
          h(CornerStrip, { palette: LIGHT, testID: "conditions-show", label: CONDITIONS_PICKER.label, radio: true, cellHeight: MAP_CELL, tight: true,
                           segments: CONDITIONS_PICKER.options.map((o) => ({ key: o.key, chip: o.chip, label: o.said, on: o.key === "change", onPress() {} })) })))
      : which === "card"
      // (T1938) the water card's picker at its tile's top, in the body's 16 px gutter, and the chart's span under it
      ? h(View, { style: { paddingHorizontal: 16, gap: 8 } },
          h(CardPicker, { palette: LIGHT, chips: horizonChips(1, "discharge", new Date(2026, 10, 28, 12)), horizon: 1, quantity: "discharge", onQuantity() {}, onPick() {} }),
          h(ChartControls, { palette: LIGHT, look: "cells", testID: "chart-span", label: CONDITIONS_WORDS.controls.span, value: "week", onPick() {}, options: CARD_SPANS }))
      : which === "tabs"
      ? h(View, { style: { flex: 1, justifyContent: "flex-end" } }, h(TabBar, { active: "map", onChange() {}, palette: LIGHT }))
      : which === "rail"
        // the whole map as it draws them (T1189: the rail's locate and layers, and the floating line at the foot: the switch and the key chip)
        ? h(View, { style: { flex: 1 } }, h(MapRail, { palette: LIGHT, onLayers() {}, me: { on: false, following: false, busy: false, notice: null, press() {}, dismiss() {} } }),
                                           h(View, { style: { flex: 1, justifyContent: "flex-end" } },
                                             h(FootLine, { palette: LIGHT }, h(MapKeyChip, { palette: LIGHT, open: false, onToggle() {} }),
                                               h(RegsLayerStrip, { col, palette: LIGHT }))))
        // the switch alone, as the floating line holds it
        : h(View, { style: { flex: 1, justifyContent: "flex-end" } }, h(FootLine, { palette: LIGHT }, h(RegsLayerStrip, { col, palette: LIGHT }))));
    const file = join(dir, `${which}-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    const shot = process.env.T1201_SHOTS ? { shot: join(process.env.T1201_SHOTS, `${which}-${w}-${scale}.png`) } : {};
    jobs.push({ page: file, size: [w, which === "tabs" || which === "key" ? 120 : which === "rail" ? 320 : 160], measure: join(dir, "measure.js"), ...shot });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out) as { labels: Label[] }[];
  return Object.fromEntries(keys.map((k, i) => [k, res[i]!.labels]));
}

/** the faults in words; [] is clean */
function faults(m: Record<string, Label[]>, words: readonly string[]): string[] {
  const out: string[] = [];
  for (const [k, labels] of Object.entries(m)) {
    for (const word of words) {
      const l = labels.find((x) => x.t.toLowerCase() === word.toLowerCase());
      if (!l) { out.push(`${k}: "${word}" not drawn`); continue; }
      if (l.lines !== 1) out.push(`${k}: "${word}" drawn on ${l.lines} lines`);
      if (l.cut) out.push(`${k}: "${word}" is cut`);
      // a word that cannot break is drawn past its cell on the web; a phone breaks it mid-word ("SALMO" / "N")
      if (l.w > l.cellW + 0.5) out.push(`${k}: "${word}" is ${l.w} wide in a ${l.cellW} cell`);
    }
  }
  return out;
}

describe("T1201 fixed-size labels at a larger system text size, laid out in Chrome", () => {
  it("the bottom bar: every tab's label is one line and whole at 1, 1.15 and 1.3, 360 and 412 wide", () => {
    const m = laidOut("tabs");
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    expect(faults(m, TABS.map((t) => t.t))).toEqual([]);
    // 0.9.0's look at the default size: at 412 wide the five tabs share the bar equally (the label's parent is the tab)
    const widths = TABS.map((t) => m["412 wide, text 1x"]!.find((l) => l.t === t.t)!.cellW);
    expect(new Set(widths).size, `the tabs at 412, 1x: ${widths}`).toBe(1);
  }, 120_000);

  // T1189 (owner 2026-11-28): the switch is the floating line's picker ("Trout & char | Salmon"), not the rail's two 44 px squares: the
  // rule (one line, whole, at every scale) is unchanged; the rail's "exactly 44 wide at 1x" went with the squares
  it("the Trout & char / Salmon switch in the floating line: both labels are one line and whole at 1, 1.15 and 1.3", () => {
    const m = laidOut("switch");
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    expect(faults(m, [SALMON_WORDS.toggle.rail.standard, SALMON_WORDS.toggle.rail.salmon])).toEqual([]);
  }, 120_000);
});

describe("T1401 the Conditions picker's four labels (Flow | Level | Temp | Change)", () => {
  it("are one line and whole at 320, 360 and 412 wide, text 1, 1.15 and 1.3 (labelMinWidth: the strip grows before a word is cut)", () => {
    const m = laidOut("conditions");
    expect(faults(m, CONDITIONS_PICKER.options.map((o) => o.chip))).toEqual([]);
  }, 120_000);

  it("(T1938) the water card's tabs, its days and the chart's times are one line and whole, at every width and text size", () => {
    const m = laidOut("card");
    expect(faults(m, ["Flow", "Level", "Change", "Now", "Sun", "29", "Wed", "Sat", "5", ...CARD_SPANS.map((s) => s[1])])).toEqual([]);
  }, 120_000);
});

describe("T1201 the switch in place: the rail and the floating line (T1201_SHOTS saves its pictures)", () => {
  it("with locate and layers over the map, and the key chip beside it, the switch's labels are still one line and whole at 1, 1.15 and 1.3", () => {
    expect(faults(laidOut("rail"), [SALMON_WORDS.toggle.rail.standard, SALMON_WORDS.toggle.rail.salmon])).toEqual([]);
  }, 120_000);
});

/**
 * (T1211, review) THE OPEN KEY BESIDE THE RAIL, AS LAID OUT: the Map key opened at the map's foot (every entry, the fish
 * obstacles on: its widest) and the map's rail at the right, one page per width and text size, the window that wide when
 * the key is drawn (`useWindowDimensions`, `WIN`); Chrome reports both boxes. The card's right edge must stop short of the rail's
 * left edge — measured, so a wider rail at a larger text size, or a wider card, fails here whatever RAIL_CLEAR says.
 */
const RECTS = `JSON.stringify((() => { const r = (id) => document.querySelector('[data-testid="' + id + '"]')?.getBoundingClientRect();
  const c = r("map-key-card"), m = r("map-rail-column"); return { card: c && c.right, rail: m && m.left, w: innerWidth }; })())`;
writeFileSync(join(dir, "rects.js"), RECTS);
function keyBesideRail(): Record<string, { card: number; rail: number; w: number }> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  const col = { flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true,
                regsLayer: "standard", salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer() {}, isolated: null,
                isolate() {}, layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: true } } } };
  for (const scale of [1, 1.3]) for (const w of WIDTHS) {
    SCALE.v = scale;
    WIN.w = w;
    render(h(View, { style: { flex: 1 } },
             h(MapRail, { palette: LIGHT, onLayers() {}, me: { on: false, following: false, busy: false, notice: null, press() {}, dismiss() {} } },
               ),
             h(View, { style: { flex: 1, justifyContent: "flex-end" } },
               h(MapLegend, { col: col as never, conditions: false, palette: LIGHT, theme: "light", mapDay: null }))));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const file = join(dir, `keyrail-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 915], measure: join(dir, "rects.js") });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1;
  WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out) as { card: number; rail: number; w: number }[];
  return Object.fromEntries(keys.map((k, i) => [k, res[i]!]));
}

/**
 * (T1189 review P3-5) THE FLOATING LINE, AS LAID OUT: the Trout & char | Salmon switch and the key chip on one line, at 320, 360 and
 * 412 wide, text 1x and 1.3x (the window that wide, `WIN`). The touch targets (the repo's `MIN_HIT`): each switch cell at least that wide
 * and the strip that tall AT 1x (the old rail check, "exactly 44 wide at 1x", restated for the new switch: a cell grows with its label
 * at a larger text size, never below); the chip that tall; the two never on each other (side by side or wrapped), both whole inside
 * the window and the strip and chip stopping short of the line's right edge (T1431: the © is no longer in the line).
 */
const LINE = `JSON.stringify((() => { const q = (id) => document.querySelector('[data-testid="' + id + '"]');
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  return { strip: box(q("regs-paint")), standard: box(q("regs-paint-standard")), salmon: box(q("regs-paint-salmon")), chip: box(q("map-key-chip")), w: innerWidth }; })())`;
writeFileSync(join(dir, "line.js"), LINE);
function floatingLine(): Record<string, { strip: Box; standard: Box; salmon: Box; chip: Box; w: number }> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  const col = { regsLayer: "standard" as const, setRegsLayer() {} };
  for (const scale of [1, 1.3]) for (const w of WIDTHS) {
    SCALE.v = scale; WIN.w = w;
    render(h(View, { style: { flex: 1, justifyContent: "flex-end" } },
             h(FootLine, { palette: LIGHT }, h(MapKeyChip, { palette: LIGHT, open: false, onToggle() {} }),
               h(RegsLayerStrip, { col, palette: LIGHT }))));
    const file = join(dir, `line-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 200], measure: join(dir, "line.js") });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1; WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out);
  return Object.fromEntries(keys.map((k, i) => [k, res[i]]));
}

/**
 * (T1408 review) THE CONDITIONS FOOT LINE, AS LAID OUT: the Key chip FIRST, then Flow | Level | Temp | Change (tight, as production draws it).
 * Boxes by Chrome at 320, 360 and 390 wide, text 1x, 1.15x and 1.3x. At 1x the line is ONE row; at 1.15x and 1.3x the picker's words are wider,
 * so the line wraps (the picker alone on its row, the chip on its own row), and then nothing may overlap the chip, nothing may be clipped, no
 * label cut. (T1431) The line keeps no room for a ©: the credits stand in the row over it.
 */
const COND = `JSON.stringify((() => { const q = (id) => document.querySelector('[data-testid="' + id + '"]');
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const cut = [...document.querySelectorAll('[data-testid="conditions-show"] *')].some((e) => !e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 0.5);
  return { cells: [...q("conditions-show").querySelectorAll('[role=radio]')].map((e) => Math.round(e.getBoundingClientRect().width * 10) / 10), chip: box(q("map-key-chip")), picker: box(q("conditions-show")), line: box(q("foot-line")), cut, w: innerWidth }; })())`;
writeFileSync(join(dir, "cond.js"), COND);
function conditionsLine(): Record<string, { chip: Box; picker: Box; line: Box; cut: boolean; w: number }> {
  const jobs: { page: string; size: [number, number]; measure: string; shot?: string }[] = [];
  const keys: string[] = [];
  for (const scale of SCALES) for (const w of [320, 360, 390]) {
    SCALE.v = scale; WIN.w = w;
    render(h(View, { style: { flex: 1, justifyContent: "flex-end" } },
             h(FootLine, { palette: LIGHT }, h(MapKeyChip, { palette: LIGHT, open: false, onToggle() {} }),
               h(CornerStrip, { palette: LIGHT, testID: "conditions-show", label: CONDITIONS_PICKER.label, radio: true, cellHeight: MAP_CELL, tight: true,
                                segments: CONDITIONS_PICKER.options.map((o) => ({ key: o.key, chip: o.chip, label: o.said, on: o.key === "flow", onPress() {} })) }))));
    const file = join(dir, `cond-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    const shot = process.env.T1408_SHOTS ? { shot: join(process.env.T1408_SHOTS, `cond-${w}-${scale}.png`) } : {};
    jobs.push({ page: file, size: [w, 200], measure: join(dir, "cond.js"), ...shot });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1; WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out);
  return Object.fromEntries(keys.map((k, i) => [k, res[i]]));
}

/**
 * (T1408 + T1343 review) THE FORECAST ROW'S KEY SLOT, AS LAID OUT: the tap hint and the pale-days line ("Pale days are forecast from few gauges", core's
 * words) under the day tiles, in the row's real width (the window less the legend bar's 2 x 14 px), with the real face. The slot reserves
 * `keySlotHeight(scale)` and must NEVER be taller than that (T1283: the row does not change height while the map moves): where one line is reserved (360 and 390 at 1x) the two stand on ONE
 * line with at least 4 px to spare; where two are reserved (320 at 1x, every width at a larger text size) the slot still holds them. A longer wording fails here, not on a phone.
 */
const SLOT = `JSON.stringify((() => { const q = (id) => document.querySelector('[data-testid="' + id + '"]');
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  return { slot: box(q("forecast-pale-slot")), hint: box(q("forecast-tap-hint")), pale: box(q("forecast-pale-key")), w: innerWidth }; })())`;
writeFileSync(join(dir, "slot.js"), SLOT);
function paleSlot(): Record<string, { slot: Box; hint: Box; pale: Box; w: number; scale: number }> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  const SAT = new Date(2026, 10, 28, 12);
  const days = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => ({ day: d, percentile: d < 2 ? 0.8 : 0.15, cover: d >= 2 ? 0.3 : d === 0 ? null : 1, steadyPercentile: d === 0 ? 0.8 : null,
                                                       elsewhere: false, unweighed: false, move: null }));
  for (const scale of SCALES) for (const w of [320, 360, 390]) {
    SCALE.v = scale; WIN.w = w;
    const state = { state: "ready", basin: { id: "COW", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days as never, 0, "discharge", SAT) } as never;
    render(h(View, { style: { width: w, paddingHorizontal: 14 } }, h(ForecastRow, { state, palette: LIGHT, onPick() {}, gaugeNote: null })));
    const file = join(dir, `slot-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 400], measure: join(dir, "slot.js") });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1; WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out);
  return Object.fromEntries(keys.map((k, i) => [k, { ...res[i], scale: SCALES[Math.floor(i / 3)]! }]));
}

/**
 * (T1189 review P3-7, T1431) ATTRIBUTION IS NEVER COVERED: on satellite the open key card must not reach Esri's "Powered by Esri" badge or the
 * printed credit words, at 390 and 360 wide (and 320), text 1x and 1.3x. The page holds the real Rules foot (MapLegend, the key opened) and the map's
 * own credits row (`MapCredits`, the badge on) placed as the Shell places it: over the WHOLE foot block, the card included
 * (`insetBottom` is the foot's height: here an anchor on the foot's top edge, `bottom: 100%`).
 */
const CREDITS = `JSON.stringify((() => { const q = (id) => document.querySelector('[data-testid="' + id + '"]');
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  return { card: box(q("map-key-card")), badge: box(q("esri-badge")), face: box(q("map-credits-line")), w: innerWidth }; })())`;
writeFileSync(join(dir, "credits.js"), CREDITS);
function keyOverCredits(): Record<string, { card: Box; badge: Box; face: Box; w: number }> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  const look = { view: "regs", modes: {}, groups: {}, basemap: "satellite" } as never;
  // both lines: the switch and the chip on two rows (the card stands higher) and on ONE row (a release with no salmon: the chip alone)
  for (const salmonOffered of [true, false]) for (const scale of [1, 1.3]) for (const w of [320, 360, 390]) {
    const col = { flowParam: "discharge", horizon: 0, mm: { onConditions: false, basemap: "satellite" }, cond: { marks: [] }, gearMarked: true,
                  regsLayer: "standard", salmonOffered, statusOk: true, salmonFacts: null, setRegsLayer() {}, isolated: null,
                  isolate() {}, layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: true } } } };
    SCALE.v = scale; WIN.w = w;
    const row = footRow(0, false, { badge: true });
    render(h(View, { style: { height: 915, width: w, justifyContent: "flex-end", overflow: "hidden" } },
             h(View, { style: { position: "relative" } },
               h(MapLegend, { col: col as never, conditions: false, palette: LIGHT, theme: "light", mapDay: null }),
               h(View, { style: { position: "absolute", left: 0, right: 0, bottom: "100%", height: 0 } },
                 h(MapCredits, { look, chrome: mapChrome("light"), row, words: printedCreditWeb() })))));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const file = join(dir, `credits-${w}-${scale}-${salmonOffered}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 915], measure: join(dir, "credits.js") });
    keys.push(`${w} wide, text ${scale}x, ${salmonOffered ? "switch and chip" : "chip alone"}`);
  }
  SCALE.v = 1; WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out);
  return Object.fromEntries(keys.map((k, i) => [k, res[i]]));
}

/**
 * (T1211 review) A CLASS SHOWN ALONE: the chip says "Showing: <class>" with "Show all" beside it. Laid out at 320, 360 and
 * 412 wide, text 1x and 1.3x, with the longest class word ("Region rules only"): each word one line and whole, each
 * target at least 44 x 44, the two side by side or wrapped but never on each other, and both inside the window.
 */
const ISO = `JSON.stringify((() => { const q = (id) => document.querySelector('[data-testid="' + id + '"]');
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const word = (e) => { const t = [...e.querySelectorAll('*')].find((x) => !x.children.length && x.textContent.trim());
    const s = getComputedStyle(t), r = t.getBoundingClientRect();
    return { text: t.textContent.trim(), lines: Math.round(r.height / (parseFloat(s.lineHeight) || r.height)), cut: t.scrollWidth > t.clientWidth + 0.5 }; };
  const c = q("map-key-chip"), a = q("map-key-show-all");
  return { chip: box(c), all: box(a), chipWord: word(c), allWord: word(a), w: innerWidth }; })())`;
writeFileSync(join(dir, "iso.js"), ISO);
type Box = { l: number; r: number; t: number; b: number; w: number; h: number };
function keyIsolated(): Record<string, { chip: Box; all: Box; chipWord: { text: string; lines: number; cut: boolean };
                                        allWord: { text: string; lines: number; cut: boolean }; w: number }> {
  const jobs: { page: string; size: [number, number]; measure: string; shot?: string }[] = [];
  const keys: string[] = [];
  for (const scale of [1, 1.3]) for (const w of WIDTHS) {
    SCALE.v = scale; WIN.w = w;
    render(h(View, { style: { flex: 1, justifyContent: "flex-end" } },
             h(FootLine, { palette: LIGHT },
               h(MapKeyChip, { palette: LIGHT, open: false, onToggle() {}, onShowAll() {},
                               isolated: { label: MAP_KEY.status.base, colour: LIGHT.waterStatus.base } }))));
    const file = join(dir, `iso-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    const shot = process.env.T1201_SHOTS ? { shot: join(process.env.T1201_SHOTS, `iso-${w}-${scale}.png`) } : {};
    jobs.push({ page: file, size: [w, 200], measure: join(dir, "iso.js"), ...shot });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1; WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out);
  return Object.fromEntries(keys.map((k, i) => [k, res[i]]));
}

describe("T1211 the floating Map key's chip (T1201's rule)", () => {
  it("the closed chip prints no word (T1408): nothing to cut at 1, 1.15 and 1.3, 320 to 412 wide", () => {
    expect(faults(laidOut("key"), [])).toEqual([]);   // (T1408) no printed word on the closed chip any more
  }, 120_000);

  it("a class shown alone: \"Showing: Region rules only\" and Show all, whole, 44 px each, apart, inside the window", () => {
    const m = keyIsolated();
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    const bad: string[] = [];
    for (const [k, r] of Object.entries(m)) {
      for (const [n, wd] of [["chip", r.chipWord], ["show all", r.allWord]] as const)
        if (wd.lines !== 1 || wd.cut) bad.push(`${k}: ${n} "${wd.text}" ${wd.lines} lines${wd.cut ? ", cut" : ""}`);
      if (r.chipWord.text !== `Showing: ${MAP_KEY.status.base}` || r.allWord.text !== MAP_KEY.chip.showAll) bad.push(`${k}: words ${r.chipWord.text} / ${r.allWord.text}`);
      for (const [n, b] of [["chip", r.chip], ["show all", r.all]] as const) {
        if (b.h < 44 - 0.5 || b.w < 44 - 0.5) bad.push(`${k}: ${n} ${b.w}x${b.h}`);
        if (b.l < 0 || b.r > r.w) bad.push(`${k}: ${n} outside the window (${b.l}-${b.r} of ${r.w})`);
      }
      if (r.chip.l < r.all.r && r.chip.r > r.all.l && r.chip.t < r.all.b && r.chip.b > r.all.t) bad.push(`${k}: chip and Show all overlap`);
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it("the floating line (the switch and the key chip): touch targets at least MIN_HIT at 1x, never on each other, whole in the window and inside the line's edges", () => {
    const m = floatingLine();
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    const bad: string[] = [];
    const over = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
    for (const [k, r] of Object.entries(m)) {
      if (k.endsWith("text 1x")) {
        for (const [n, c] of [["Game fish", r.standard], ["Salmon", r.salmon]] as const) if (c.w < MIN_HIT - 0.5) bad.push(`${k}: the ${n} cell is ${c.w} wide`);
        if (r.strip.h < MIN_HIT - 0.5) bad.push(`${k}: the strip is ${r.strip.h} tall`);
      }
      if (r.chip.h < MIN_HIT - 0.5) bad.push(`${k}: the key chip is ${r.chip.h} tall`);
      if (over(r.strip, r.chip)) bad.push(`${k}: the switch and the key chip overlap`);
      for (const [n, b] of [["the switch", r.strip], ["the key chip", r.chip]] as const)
        if (b.l < 0 || b.r > r.w - FOOT_EDGE + 0.5) bad.push(`${k}: ${n} is not whole inside the line (${b.l}-${b.r} of ${r.w}, edge ${FOOT_EDGE})`);
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it("(T1408) the Conditions line: chip first at x 16 on every width and text size; ONE row at 1x (320 to 390); wrapped at 1.15x and 1.3x with nothing over the © or the chip and nothing cut", () => {
    const m = conditionsLine();
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    const bad: string[] = [];
    const over = (a: Box, b: Box) => a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5;
    for (const [k, r] of Object.entries(m)) {
      if (Math.abs(r.chip.l - 16) > 0.5) bad.push(`${k}: the chip is at x ${r.chip.l}, not 16`);
      if (r.chip.w < MIN_HIT - 0.5 || r.chip.h < MIN_HIT - 0.5) bad.push(`${k}: the chip is ${r.chip.w} x ${r.chip.h}`);
      if (r.picker.h < MIN_HIT - 0.5) bad.push(`${k}: the picker is ${r.picker.h} tall`);
      if (r.cut) bad.push(`${k}: a picker label is cut`);
      for (const [n, b] of [["the chip", r.chip], ["the picker", r.picker]] as const) {
        if (b.l < -0.5 || b.r > r.w - FOOT_EDGE + 0.5) bad.push(`${k}: ${n} is outside the line (${b.l}-${b.r} of ${r.w}, edge ${FOOT_EDGE})`);
      }
      if (over(r.chip, r.picker)) bad.push(`${k}: the chip and the picker overlap`);
      const oneRow = Math.abs(r.chip.t - r.picker.t) < 1;
      if (k.endsWith("text 1x") && !oneRow) bad.push(`${k}: the line wrapped at normal text`);
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it("(T1408, T1343) the forecast row's key slot never grows: the hint and the pale line are one line with 4 px to spare at 1x, the slot is its reserved height at every text size", () => {
    const m = paleSlot();
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    const bad: string[] = [];
    for (const [k, r] of Object.entries(m)) {
      if (r.slot.h > keySlotHeight(r.scale, r.w - 28) + 0.5) bad.push(`${k}: the slot GREW: ${r.slot.h} tall, reserved ${keySlotHeight(r.scale, r.w - 28)}`);
      // one line reserved <=> it must be one line, with the spare
      if (keySlotHeight(r.scale, r.w - 28) < 2 * 20) {
        if (Math.abs(r.hint.t - r.pale.t) > 6) bad.push(`${k}: the hint and the pale line are on two lines`);
        if (r.pale.r > r.slot.r - 4) bad.push(`${k}: the pale line ends ${r.pale.r}, only ${Math.round((r.slot.r - r.pale.r) * 10) / 10} px from the slot's edge ${r.slot.r}`);
      }
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it("on satellite the open key card never covers Esri's badge or the credit words (390, 360 and 320 wide, text 1x and 1.3x; measured)", () => {
    const m = keyOverCredits();
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    const over = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
    const bad: string[] = [];
    for (const [k, r] of Object.entries(m)) {
      if (!(r.card.w > 0 && r.badge.w > 0)) { bad.push(`${k}: card or badge not drawn`); continue; }
      if (over(r.card, r.badge)) bad.push(`${k}: the card reaches the Esri badge (card ${r.card.l}-${r.card.r} x ${r.card.t}-${r.card.b}, badge ${r.badge.l}-${r.badge.r} x ${r.badge.t}-${r.badge.b})`);
      if (over(r.card, r.face)) bad.push(`${k}: the card reaches the credit words`);
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it("opened at its widest, the card stops short of the rail at 320, 360 and 412 wide, text 1x and 1.3x (measured)", () => {
    const m = keyBesideRail();
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    const bad = Object.entries(m).filter(([, r]) => !(r.card > 0 && r.rail > 0 && r.card <= r.rail - 4))
      .map(([k, r]) => `${k}: card right ${r.card}, rail left ${r.rail}`);
    expect(bad).toEqual([]);
  }, 120_000);
});

/**
 * (T1401) THE SHARED PARTS AT A LARGER TEXT SIZE: the Badge (one line, never wrapped, never cut, a row of them drops one to the
 * next line whole) and a LegendRow (its words never cut, the swatch cell kept) at 320, 360 and 390 wide, text 1, 1.15 and 1.3.
 */
const BADGE_WORDS = ["Estimate", "Spawning", "DFO", "B.C."] as const;
const KEY_WORDS = ["Very low", "Tap a ring on the map to open that stretch and see its rules"] as const;
function partsLaidOut(): Record<string, Label[]> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  for (const scale of SCALES) for (const w of [320, 360, 390]) {
    SCALE.v = scale; WIN.w = w;
    render(h(View, { style: { flex: 1, padding: 16, rowGap: 8 } },
             h(BadgeRow, null, ...BADGE_WORDS.map((t, i) => h(Badge, { key: t, palette: LIGHT, look: i === 1 ? "strong" : "quiet", label: t }))),
             ...KEY_WORDS.map((t) => h(LegendRow, { key: t, palette: LIGHT, swatch: h(Swatch, { kind: "line", colour: LIGHT.ink }) }, t))));
    const file = join(dir, `parts-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 240], measure: join(dir, "measure.js") });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1; WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out) as { labels: Label[] }[];
  return Object.fromEntries(keys.map((k, i) => [k, res[i]!.labels]));
}

describe("T1401 the shared Badge and LegendRow at 1, 1.15 and 1.3, 320 to 390 wide", () => {
  it("every badge is one line and whole; every key row's words are whole (they may wrap, never cut)", () => {
    const m = partsLaidOut();
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    expect(faults(m, BADGE_WORDS)).toEqual([]);
    const bad: string[] = [];
    for (const [k, labels] of Object.entries(m)) for (const word of KEY_WORDS) {
      const l = labels.find((x) => x.t === word);
      if (!l) { bad.push(`${k}: "${word}" not drawn`); continue; }
      if (l.cut) bad.push(`${k}: "${word}" is cut`);
      if (l.w > l.cellW + 0.5) bad.push(`${k}: "${word}" is ${l.w} wide in a ${l.cellW} cell`);
    }
    expect(bad).toEqual([]);
  }, 120_000);
});

/**
 * (T1401, T1372 items 1, 2, 9) THE KEY CARD'S ROWS at 1, 1.15 and 1.3, 320 / 360 / 390 wide: the Conditions card (the five bands, the
 * flow-change line, the ring) with Change's three colours and Temperature's bands, and the Runs card. Every row's words are
 * whole (a row may wrap, a word is never cut or wider than its cell) and the card stops short of the rail.
 */
writeFileSync(join(dir, "measure-card.js"), `(() => { const m = JSON.parse(${MEASURE}); const c = document.querySelector('[data-testid="map-key-card"]')?.getBoundingClientRect();
  m.card = c ? { r: c.right, w: c.width } : null; return JSON.stringify(m); })()`);
const CARD_FOR = { temperature: false, moves: true, change: false,
                   ring: { label: LEVEL_RING_KEY, fill: LIGHT.sub, ring: LIGHT.ink } } as const;
const CARDS = {
  conditions: () => h(ConditionsKeyGroups, { palette: LIGHT, theme: "light", f: CARD_FOR }),
  change: () => h(ConditionsKeyGroups, { palette: LIGHT, theme: "light", f: { ...CARD_FOR, change: true } }),
  temperature: () => h(ConditionsKeyGroups, { palette: LIGHT, theme: "light", f: { ...CARD_FOR, temperature: true, moves: false, ring: null } }),
  runs: () => h(RunsKeyGroups, { palette: LIGHT, theme: "light", today: true }),
  runsDay: () => h(RunsKeyGroups, { palette: LIGHT, theme: "light", today: false }),
} as const;
const CARD_WORDS: Record<keyof typeof CARDS, readonly string[]> = {
  conditions: [...BAND_SHORT_ORDER.map((b) => bandShort(b)!), MOVE_KEY_WORDS.lead, ...MOVE_KEY_WORDS.moves.map((m) => m.word), LEVEL_RING_KEY],
  change: [CHANGE_LEGEND.high, CHANGE_LEGEND.mid, CHANGE_LEGEND.low],
  temperature: TEMP_LEGEND.metric.map((b) => b.label),
  runs: MAP_KEY.runs.rows.map((r) => r.label),
  runsDay: runsKey(false).rows.map((r) => r.label),
};
function cardsLaidOut(which: keyof typeof CARDS): Record<string, { labels: Label[]; card: { r: number; w: number } | null }> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  for (const scale of SCALES) for (const w of [320, 360, 390]) {
    SCALE.v = scale; WIN.w = w;
    render(h(View, { style: { flex: 1, paddingLeft: 14, paddingTop: 16 } }, h(MapKeyCard, { palette: LIGHT, groups: CARDS[which]() })));
    const file = join(dir, `card-${which}-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 700], measure: join(dir, "measure-card.js") });
    keys.push(`${which}: ${w} wide, text ${scale}x`);
  }
  SCALE.v = 1; WIN.w = 1024;
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out) as { labels: Label[]; card: { r: number; w: number } | null }[];
  return Object.fromEntries(keys.map((k, i) => [k, res[i]!]));
}

describe("T1401 the key card's rows at 1, 1.15 and 1.3, 320 to 390 wide", () => {
  for (const which of Object.keys(CARDS) as (keyof typeof CARDS)[]) {
    it(`${which}: every row's words whole, none cut or wider than its cell, the card clear of the rail`, () => {
      const m = cardsLaidOut(which);
      if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
      const bad: string[] = [];
      for (const [k, r] of Object.entries(m)) {
        const width = Number(/(\d+) wide/.exec(k)![1]);
        if (!r.card) { bad.push(`${k}: card not drawn`); continue; }
        if (r.card.r > width - RAIL_CLEAR + 0.5) bad.push(`${k}: card right ${r.card.r} reaches the rail's room (${width - RAIL_CLEAR})`);
        for (const word of CARD_WORDS[which]) {
          const l = r.labels.find((x) => x.t === word);
          if (!l) { bad.push(`${k}: "${word}" not drawn`); continue; }
          if (l.cut) bad.push(`${k}: "${word}" is cut`);
          if (l.w > l.cellW + 0.5) bad.push(`${k}: "${word}" is ${l.w} wide in a ${l.cellW} cell`);
        }
      }
      expect(bad).toEqual([]);
    }, 120_000);
  }
  it("'Very low' is whole on one line at every size (the cut 'Very' of T1372 item 1)", () => {
    const m = cardsLaidOut("conditions");
    const bad = Object.entries(m).filter(([, r]) => r.labels.find((x) => x.t === "Very low")?.lines !== 1).map(([k]) => k);
    expect(bad).toEqual([]);
  }, 120_000);
});
