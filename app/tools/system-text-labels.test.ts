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
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const SCALE = vi.hoisted(() => ({ v: 1 }));
/** (T1211 review) the window width components read (`useWindowDimensions`): jsdom's is 0, so a page is drawn for the width it is laid out at */
const WIN = vi.hoisted(() => ({ w: 1024, h: 915 }));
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
  return { ...rn, Text, useWindowDimensions: () => ({ width: WIN.w, height: WIN.h, scale: 1, fontScale: SCALE.v }) };
});
const { PixelRatio, View } = await import("react-native");
vi.spyOn(PixelRatio, "getFontScale").mockImplementation(() => SCALE.v);
const { snapshot } = await import("./wide-snapshot");
const { LIGHT } = await import("../packages/ui-native/src/theme");
const { TabBar } = await import("../packages/ui-native/src/TabBar");
const { MapRail } = await import("../packages/ui-native/src/MapRail");
const { RegsLayerStrip } = await import("../packages/ui-native/src/shell/RegsLayerStrip");
const { TABS } = await import("../packages/ui-native/src/TabBar");
const { MapLegend } = await import("../packages/ui-native/src/shell/MapLegend");
const { MAP_KEY, SALMON_WORDS, CONDITIONS_WORDS } = await import("@app/core");
const { CardPicker } = await import("../packages/ui-native/src/CardPicker");
const { ChartControls } = await import("../packages/ui-native/src/ChartControls");
const { horizonChips, LayoutWidthContext } = await import("@app/ui");
const { MapCredits } = await import("../packages/map/src/MapCredits");
const { mapChrome, footRow } = await import("../packages/map/src/index");
const { printedCreditWeb } = await import("../packages/map/src/credits");
const { MIN_HIT } = await import("../packages/ui-native/src/regs/hit");
const { ForecastRow, keySlotHeight } = await import("../packages/ui-native/src/shell/ForecastRow");
const { forecastRowVM } = await import("@app/core");
const { Badge, BadgeRow } = await import("../packages/ui-native/src/Badge");
const { LegendRow, Swatch } = await import("../packages/ui-native/src/Legend");
const { ConditionsFoot } = await import("../packages/ui-native/src/shell/ConditionsFoot");
const { InfoFoot } = await import("../packages/ui-native/src/shell/InfoFoot");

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
// Chrome is run while this thread waits: without a turn between the tests vitest hears nothing for a minute on a slow machine and fails the run (T1493)
afterEach(() => new Promise((done) => setTimeout(done, 0)));
writeFileSync(join(dir, "measure.js"), MEASURE);

type Label = { t: string; lines: number; cut: boolean; w: number; cellW: number; size: number };
const CARD_SPANS = [["72h", CONDITIONS_WORDS.spanShort["72h"]], ["week", CONDITIONS_WORDS.spanShort.week], ["year", CONDITIONS_WORDS.spanShort.year]] as const;
const SCALES = [1, 1.15, 1.3] as const;
const WIDTHS = [320, 360, 412] as const;

function laidOut(which: "tabs" | "switch" | "card"): Record<string, Label[]> {
  const jobs: { page: string; size: [number, number]; measure: string; shot?: string }[] = [];
  const keys: string[] = [];
  for (const scale of SCALES) for (const w of WIDTHS) {
    SCALE.v = scale; WIN.w = w;
    const col = { regsLayer: "standard" as const, setRegsLayer() {} };
    render(which === "card"
      // (T1938) the water card's picker at its tile's top, in the body's 16 px gutter, and the chart's span under it
      ? h(View, { style: { paddingHorizontal: 16, gap: 8 } },
          h(CardPicker, { palette: LIGHT, chips: horizonChips(1, new Date(2026, 10, 28, 12)), horizon: 1, quantity: "discharge", onQuantity() {}, onPick() {} }),
          h(ChartControls, { palette: LIGHT, look: "cells", testID: "chart-span", label: CONDITIONS_WORDS.controls.span, value: "week", onPick() {}, options: CARD_SPANS }))
      : which === "tabs"
      ? h(View, { style: { flex: 1, justifyContent: "flex-end" } }, h(TabBar, { active: "map", onChange() {}, palette: LIGHT }))
        // the switch alone, as the map's card holds it (the whole card: `cardLaid`)
        : h(View, { style: { flex: 1, justifyContent: "flex-end" } }, h(View, { style: { flexDirection: "row", marginHorizontal: 11.5 } }, h(RegsLayerStrip, { col, palette: LIGHT }))));
    const file = join(dir, `${which}-${w}-${scale}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    const shot = process.env.T1201_SHOTS ? { shot: join(process.env.T1201_SHOTS, `${which}-${w}-${scale}.png`) } : {};
    jobs.push({ page: file, size: [w, which === "tabs" ? 120 : 160], measure: join(dir, "measure.js"), ...shot });
    keys.push(`${w} wide, text ${scale}x`);
  }
  SCALE.v = 1; WIN.w = 1024;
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
    // (T2197) the words stand apart. MUTATION: capitals at 320 wide, text 1.3x ran into each other ("FACTSSPOTSMORE")
    const close = Object.entries(m).flatMap(([k, ls]) => {
      const at = TABS.map((t) => ls.find((l) => l.t.toLowerCase() === t.t.toLowerCase())!);
      return at.slice(1).flatMap((l, i) => { const gap = (l.cellW - l.w + at[i]!.cellW - at[i]!.w) / 2; return gap < 9 ? [`${k}: ${at[i]!.t} and ${l.t} are ${gap} apart`] : []; });
    });
    expect(close).toEqual([]);
    // 0.9.0's look at the default size: at 412 wide the five tabs share the bar equally (the label's parent is the tab)
    const widths = TABS.map((t) => m["412 wide, text 1x"]!.find((l) => l.t === t.t)!.cellW);
    expect(new Set(widths).size, `the tabs at 412, 1x: ${widths}`).toBe(1);
  }, 120_000);

  // T1189 (owner 2026-11-28): the switch is the map card's picker ("Trout & char | Salmon"), not the rail's two 44 px squares: the
  // rule (one line, whole, at every scale) is unchanged; the rail's "exactly 44 wide at 1x" went with the squares
  it("the Trout & char / Salmon switch on the map's card: both labels are one line and whole at 1, 1.15 and 1.3", () => {
    const m = laidOut("switch");
    if (process.env.T1201_DEBUG) console.log(JSON.stringify(m));
    expect(faults(m, [SALMON_WORDS.toggle.rail.standard, SALMON_WORDS.toggle.rail.salmon])).toEqual([]);
  }, 120_000);
});

describe("T1401 the water card's picker", () => {
  it("(T1938) the water card's tabs, its days and the chart's times are one line and whole, at every width and text size", () => {
    const m = laidOut("card");
    expect(faults(m, ["Flow", "Level", "Change", "Now", "Sun", "29", "Wed", "Sat", "5", ...CARD_SPANS.map((s) => s[1])])).toEqual([]);
  }, 120_000);
});

/**
 * (T2198, T2197) THE ONE CARD OF THE THREE MAPS, LAID OUT with the real face: the Rules, the Conditions and the Facts map's (Runs, Stocked, Depth), shut, with the whole key open,
 * and on Rules with one colour shown alone. No word is cut or stands outside its box, every control is 44 px, and the Key button is the same box in the same corner on all.
 */
writeFileSync(join(dir, "cond.js"), `JSON.stringify((() => { const q = (id) => document.querySelector('[data-testid="' + id + '"]'), box = (e) => e.getBoundingClientRect();
  const c = box(q("the-foot")), corner = box(q("map-key-chip")), popup = q("map-popup"), cards = [q("rules-map-card") ?? q("conditions-card") ?? q("facts-map-card"), popup].filter(Boolean);
  const words = cards.flatMap((k) => [...k.querySelectorAll("[dir=auto]")].filter((e) => e.textContent.trim()).map((e) => [e, box(k)]));
  return { w: innerWidth, tall: Math.round(box(cards[0]).height), cards: cards.map((k) => ({ l: box(k).left, r: box(k).right })), key: [corner.left, corner.top, corner.width, corner.height].map(Math.round).join(),
    cut: words.filter(([e]) => e.scrollWidth > e.clientWidth + 0.5).map(([e]) => e.textContent),
    out: words.filter(([e, k]) => box(e).left < k.left - 0.5 || box(e).right > k.right + 0.5).map(([e]) => e.textContent),
    broken: words.flatMap(([e]) => { const out = [], walk = document.createTreeWalker(e, 4); for (let n; (n = walk.nextNode());) for (const m of n.data.matchAll(/[^ -]+/g)) {
      const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (new Set([...g.getClientRects()].map((b) => Math.round(b.top))).size > 1) out.push(m[0]); } return out; }),
    low: cards.flatMap((k) => [...k.querySelectorAll("[role=radio],[role=button]")]).filter((e) => box(e).height < 43.5).map((e) => e.dataset.testid + " " + box(e).height),
    days: q("conditions-days") ? [...q("conditions-days").children].map((e) => e.textContent) : null }; })())`);
interface CardLaid { w: number; /** the card alone */ tall: number; cards: { l: number; r: number }[]; key: string; cut: string[]; broken: string[]; out: string[]; low: string[]; days: string[] | null }
const TO = () => {};
const SHARED = { obstaclesFar: false, landFar: false, regsLayer: "standard", layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: true }, layers: { gauges: true, temperature: true } } } };
const rulesCol = (isolated: string | null) => ({ ...SHARED, mm: { onConditions: false }, gearMarked: true, salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: TO, isolated, isolate: TO });
const conditionsCol = () => ({ ...SHARED, dayAhead: 0, pickDay: TO, mm: { onConditions: true },
  over: { line: { dir: "up", text: "12 rivers rise a lot, most Wed", short: "12 rivers rise a lot", up: new Set([2, 3]), down: new Set([3]) }, room: { text: "12 rivers rise a lot, most Wed", short: "12 rivers rise a lot" }, only: false, setOnly: TO, clarity: "shown" }, forecastFrom: { use: null },
  forecastRow: { state: "ready", basin: { id: "COW", name: "Cowichan" },
                 vm: forecastRowVM("Cowichan", [0, 1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, percentile: 0.8, cover: 1, unweighed: false, move: null })) as never, 0, "discharge", new Date(2026, 10, 28, 12)) } });
const factsCol = (picked: "runs" | "stocked" | "depth") => ({ ...SHARED, mm: { onConditions: false }, runsOffered: true, hasStocked: true, stocking: { feed: null, loading: false, lost: false, again: TO }, stockedState: "ready", stockedAll: true, infoStocked: picked === "stocked", infoDepth: picked === "depth",
  depthSegment: { has: true, file: "ready", fine: false, sheets: 3 }, chartMarks: true, chooseInfo: TO, onChooseLayer: TO,
  runs: { species: ["ST", "CO"], chosen: ["ST"], facts: null, season: null, loading: false, problem: null, pentad: 0, today: 0, year: 2026, playing: false, toggle: TO, only: TO, all: TO, setPentad: TO, setPlaying: TO } });
const MAPS = {
  rules: () => h(MapLegend, { col: rulesCol(null) as never, conditions: false, palette: LIGHT, theme: "light", mapDay: null }),
  "rules, one colour alone": () => h(MapLegend, { col: rulesCol("base") as never, conditions: false, palette: LIGHT, theme: "light", mapDay: null }),
  conditions: () => h(ConditionsFoot, { col: conditionsCol() as never, palette: LIGHT, theme: "light" }),
  runs: () => h(InfoFoot, { col: factsCol("runs") as never, palette: LIGHT, theme: "light" }),
  stocked: () => h(InfoFoot, { col: factsCol("stocked") as never, palette: LIGHT, theme: "light" }),
  depth: () => h(InfoFoot, { col: factsCol("depth") as never, palette: LIGHT, theme: "light" }),
} as const;
function cardLaid(open: boolean, widths: readonly number[] = [320, 360, 390], tall = 915): Record<string, CardLaid & { map: string; at: string }> {
  const jobs: { page: string; size: [number, number]; measure: string; shot?: string }[] = [], keys: { map: string; at: string }[] = [];
  for (const map of Object.keys(MAPS) as (keyof typeof MAPS)[]) for (const scale of [...SCALES, 2]) for (const w of widths) {
    SCALE.v = scale; WIN.w = w; WIN.h = tall;
    const r = render(h(LayoutWidthContext.Provider, { value: w }, h(View, { testID: "the-foot", style: { flex: 1, width: w, justifyContent: "flex-end" } }, MAPS[map]())));
    if (open) fireEvent.click(r.getByTestId("map-key-chip"));
    const name = `map-${map.replace(/\W+/g, "-")}-${open}-${w}-${scale}`, file = join(dir, `${name}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 900], measure: join(dir, "cond.js"), ...(process.env.T1201_SHOTS ? { shot: join(process.env.T1201_SHOTS, `${name}.png`) } : {}) });
    keys.push({ map, at: `${w} wide, text ${scale}x` });
  }
  SCALE.v = 1; WIN.w = 1024; WIN.h = 915;
  const res = JSON.parse(execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })], { encoding: "utf8", timeout: 120_000 })) as CardLaid[];
  return Object.fromEntries(keys.map((k, i) => [`${k.map}, ${k.at}`, { ...res[i]!, ...k }]));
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
  return { card: box(q("map-popup")), badge: box(q("esri-badge")), face: box(q("map-credits-line")), w: innerWidth }; })())`;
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

type Box = { l: number; r: number; t: number; b: number; w: number; h: number };

describe("the cards at the foot of the maps (T1201's rule)", () => {
  for (const open of [false, true]) it(`the card of each map, its key ${open ? "open" : "shut"}: nothing cut, no word broken, nothing outside it, every control 44 px tall, one Key button for all, 320 to 390 wide, text 1, 1.15, 1.3 and 2`, () => {
    const all = cardLaid(open), chip = new Map<string, Set<string>>();
    for (const r of Object.values(all)) chip.set(r.at, (chip.get(r.at) ?? new Set()).add(r.key));
    const bad = Object.entries(all).flatMap(([k, r]) => [
      ...r.cards.filter((c) => c.l < 0 || c.r > r.w + 0.5).map((c) => `${k}: a card is ${c.l}-${c.r} of ${r.w}`),
      ...r.cut.map((t) => `${k}: "${t}" is cut`), ...r.broken.map((t) => `${k}: "${t}" is broken over two lines`), ...r.out.map((t) => `${k}: "${t}" is outside the card`), ...r.low.map((t) => `${k}: ${t} is too low`),
      ...(!r.days || (r.days.length === 8 && r.days.every((d) => d.length > 2)) ? [] : [`${k}: the days are ${r.days.join()}`])]);
    expect(bad).toEqual([]);
    // MUTATION: a wider Key button on one map ("for conditions the key button is bigger then rules or facts")
    expect([...chip].filter(([, boxes]) => boxes.size > 1).map(([at, boxes]) => `${at}: ${[...boxes].join(" / ")}`)).toEqual([]);
  }, 120_000);

  it("(T2197) on the smallest phone (320 x 569) the Rules and Facts cards do not reach up to the map's buttons, at any text size", () => {
    // 451 from under the clock to the tabs; the buttons end at 158, the card stands 10 over the tabs
    expect(Object.entries(cardLaid(false, [320], 569)).filter(([, r]) => r.map !== "conditions" && r.tall > 451 - 158 - 10).map(([k, r]) => `${k}: ${r.tall} tall`)).toEqual([]);
  }, 60_000);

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
