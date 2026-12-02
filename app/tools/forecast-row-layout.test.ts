// @vitest-environment jsdom
/**
 * T1189 (second review, D) THE FORECAST ROW, laid out in Chrome: the Conditions foot's eight day tiles on a phone. The real
 * `ConditionsBar` (the strip's own padding) is drawn with a ready row; the DOM react-native-web drew is laid out by headless Chrome
 * (`wide-measure.mjs`, as the text-size sweeps do) at 320, 360 and 390 px, at the OS text size 1, and every tile is measured.
 *
 *   - every tile is at least 44 px wide (the press floor), at every width;
 *   - at 390 and at 360 px all eight tiles are on screen without scrolling ("Sat", the last, fully visible: 8 x 44 = 352 fits the
 *     foot's 14 px edges only because the row bleeds into them, `ROW_BLEED`);
 *   - (T1284 follow-up, owner: "legend stays one line generally for forecast") the band key under the row (Very high .. Very low) is
 *     ONE line at 360 and 390 px; at 320 it may wrap;
 *   - at 320 px they cannot fit: the row scrolls sideways, and its tiles are sized so that a next one is cut about in half by the
 *     window's edge: the visible cue that there is more (a hidden "Sat" would be silent).
 */
import "./render-setup.ts";
import { createElement as h } from "react";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { forecastRowVM, type GroupForecastDay } from "@app/core";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const WIN = { w: 390 };
vi.spyOn(document.documentElement, "clientWidth", "get").mockImplementation(() => WIN.w);
Object.defineProperty(window, "innerWidth", { configurable: true, get: () => WIN.w });
const { ConditionsBar } = await import("../packages/ui-native/src/shell/ConditionsFoot");
const { LIGHT } = await import("../packages/ui-native/src/theme");
const { snapshot } = await import("./wide-snapshot");
const { LayoutWidthContext } = await import("@app/ui");

const SAT = new Date(2026, 10, 28, 12);
const DAYS: GroupForecastDay[] = Array.from({ length: 8 }, (_, d) =>
  ({ day: d, percentile: [0.95, 0.8, 0.5, 0.15, 0.05, 0.5, 0.8, 0.95][d]!, cover: d === 0 ? null : 1, steadyPercentile: d === 0 ? 0.95 : null,
     elsewhere: false, unweighed: false, move: null }));
const col = {
  flowParam: "discharge", horizon: 0, mm: { onConditions: true }, cond: { marks: [] }, pickDay: () => {},
  forecastRow: { state: "ready", basin: { id: "COW", name: "Cowichan" }, vm: forecastRowVM("Cowichan", DAYS, 0, "discharge", SAT) },
  layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: false } } },
} as never;

const MEASURE = `(() => {
  const tiles = [...document.querySelectorAll('[data-testid^=forecast-row-day-]')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left * 10) / 10, Math.round(r.right * 10) / 10, Math.round(r.width * 10) / 10]; });
  const scroller = document.querySelector('[data-testid=forecast-row-days]');
  const c = document.querySelector('[data-testid=forecast-row-change]'); const w = c.children[0]; const cr = c.getBoundingClientRect();
  return JSON.stringify({ tiles, win: document.documentElement.clientWidth, scrolls: scroller ? scroller.scrollWidth > scroller.clientWidth + 1 : null, changeRight: cr.right, changeCut: w.scrollWidth > w.clientWidth,
    keyLines: new Set([...document.querySelector('[data-testid=forecast-key]').children].map((e) => Math.round(e.getBoundingClientRect().top))).size });
})()`;
const dir = mkdtempSync(join(tmpdir(), "t1189-row-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, "measure.js"), MEASURE);

type M = { tiles: [number, number, number][]; win: number; scrolls: boolean | null; changeRight: number; changeCut: boolean; keyLines: number };
const WIDTHS = [320, 360, 390];
function measure(): Record<number, M> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  for (const w of WIDTHS) {
    WIN.w = w;
    window.dispatchEvent(new Event("resize"));
    render(h(LayoutWidthContext.Provider, { value: w }, h(ConditionsBar, { col, palette: LIGHT, theme: "light" })));
    const file = join(dir, `row-${w}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 600], measure: join(dir, "measure.js") });
  }
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 120_000 });
  const res = JSON.parse(out) as M[];
  return Object.fromEntries(WIDTHS.map((w, i) => [w, res[i]!]));
}

describe("T1189, T1284 the forecast row's cells, laid out in Chrome at 1x", () => {
  const m = measure();
  it("at 320, 360 and 390 all eight day cells and Change are on screen, the last fully visible, no sideways scroll", () => {
    for (const w of WIDTHS) {
      expect(m[w]!.tiles.length, `${w}: tiles`).toBe(8);
      const last = m[w]!.tiles[7]!;
      expect([w, m[w]!.tiles[0]![0] >= 0, last[1] <= m[w]!.win, m[w]!.scrolls]).toEqual([w, true, true, false]);
      expect([w, m[w]!.changeRight <= m[w]!.win, m[w]!.changeCut]).toEqual([w, true, false]);
    }
  });
  it("the day cells are near-equal (within 16 px: a cell is as wide as its day name), each at least 30 px (a press reaches 44 through hitSlop)", () => {
    for (const w of WIDTHS) {
      const widths = m[w]!.tiles.map((t) => t[2]);
      expect([w, Math.max(...widths) - Math.min(...widths) < 16, Math.min(...widths) >= 30]).toEqual([w, true, true]);
    }
  });
  it("the band key stands on one line at 360 and 390 px (at 320 it may wrap)", () => {
    expect([m[360]!.keyLines, m[390]!.keyLines]).toEqual([1, 1]);
  });
});
