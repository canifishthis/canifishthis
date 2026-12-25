// @vitest-environment jsdom
/**
 * T1938 THE WATER CARD'S PICKER, laid out in Chrome (`wide-measure.mjs`, as `forecast-row-layout.test.ts`): the real `CardPicker` at
 * the top of a card at 320, 360, 390 and 900 px.
 *
 * What the owner saw on staging (T1304, 2026-11-29): "the now forecast buttons … first they jump around and second you can't select every
 * forecast day, the slide across doesn't move to see the other days and it overflows in a way that is ugly". So: the picker stays inside
 * its card, every day stands in the row, the row scrolls where the days are wider than the card, and nothing moves on a pick.
 */
import "./render-setup.ts";
import { createElement as h } from "react";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { horizonChips } from "@app/ui";

const WIN = { w: 390 };
vi.spyOn(document.documentElement, "clientWidth", "get").mockImplementation(() => WIN.w);
Object.defineProperty(window, "innerWidth", { configurable: true, get: () => WIN.w });
const { CardPicker } = await import("../packages/ui-native/src/CardPicker");
const { LIGHT } = await import("../packages/ui-native/src/theme");
const { snapshot } = await import("./wide-snapshot");
const { View } = await import("react-native");

const TODAY = new Date(2026, 10, 28, 12);
const MEASURE = `(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left * 10) / 10, Math.round(b.right * 10) / 10]; };
  const list = document.querySelector('[data-testid=panel-horizons-list]');
  const scroller = list ? list.parentElement.parentElement : null;
  const days = list ? [...list.children].map((e) => r(e)) : [];
  const card = document.querySelector('[data-testid=card]');
  return JSON.stringify({ win: document.documentElement.clientWidth, card: r(card), show: [...document.querySelectorAll('[data-testid=card-show] [role=radio]')].map((e) => r(e)),
    days, scrolls: scroller ? scroller.scrollWidth > scroller.clientWidth + 1 : null, scroller: scroller ? r(scroller) : null,
    docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 });
})()`;
const dir = mkdtempSync(join(tmpdir(), "t1304-picker-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, "measure.js"), MEASURE);

type Pair = [number, number];
type M = { win: number; card: Pair; show: Pair[]; days: Pair[]; scrolls: boolean | null; scroller: Pair | null; docOverflow: boolean };
const WIDTHS = [320, 360, 390, 900];
const PICKS = [0, 1, 7] as const;

function measure(): Record<string, M> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  for (const w of WIDTHS) for (const on of PICKS) {
    WIN.w = w;
    window.dispatchEvent(new Event("resize"));
    // the estimate tile as DonorPanel draws it: the picker is the tile's top, edge to edge, in the body's 16 px gutter
    const card = h(View, { style: { paddingHorizontal: 16 } },
                   h(View, { testID: "card", style: { borderWidth: 1 } },
                     h(CardPicker, { palette: LIGHT, chips: horizonChips(on, "discharge", TODAY), horizon: on, quantity: "discharge", onQuantity: () => {}, onPick: () => {} })));
    render(card);
    const file = join(dir, `picker-${w}-${on}.html`);
    writeFileSync(file, snapshot());
    cleanup();
    jobs.push({ page: file, size: [w, 700], measure: join(dir, "measure.js") });
    keys.push(`${w}:${on}`);
  }
  const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                           { encoding: "utf8", timeout: 180_000 });
  const res = JSON.parse(out) as M[];
  return Object.fromEntries(keys.map((k, i) => [k, res[i]!]));
}

describe("T1938 the water card's picker, laid out in Chrome", () => {
  const m = measure();
  it("stays inside the card and the window at every width", () => {
    for (const w of WIDTHS) for (const on of PICKS) {
      const x = m[`${w}:${on}`]!;
      const right = Math.max(...x.show.map((s) => s[1]), x.scroller![1]);
      expect([w, on, x.show[0]![0], right <= x.card[1], x.docOverflow]).toEqual([w, on, x.card[0] + 1, true, false]);
    }
  });
  it("Now and all seven days stand in the row, each at least 44 px: in full from 390, on a row that scrolls below it", () => {
    for (const w of WIDTHS) {
      const x = m[`${w}:0`]!;
      const need = x.days.at(-1)![1] - x.days[0]![0];
      expect([w, x.days.length, x.days.every(([l, r]) => r - l >= 44), x.scrolls, need > x.scroller![1] - x.scroller![0] + 1])
        .toEqual([w, 8, true, w < 390, w < 390]);
    }
  });
  it("the three tabs are as wide as each other, share a phone's card, and stay at the left of a wide one", () => {
    for (const w of WIDTHS) {
      const { show, card } = m[`${w}:0`]!;
      const widths = show.map(([l, r]) => Math.round(r - l));
      expect([w, Math.max(...widths) - Math.min(...widths) <= 1, card[1] - show.at(-1)![1] <= 2]).toEqual([w, true, w < 900]);
    }
  });
  it("nothing moves when another day is picked (Now, Sun, Sat)", () => {
    for (const w of WIDTHS) for (const on of PICKS)
      expect([w, on, m[`${w}:${on}`]!.show, m[`${w}:${on}`]!.days]).toEqual([w, on, m[`${w}:0`]!.show, m[`${w}:0`]!.days]);
  });
});
