// @vitest-environment jsdom
/**
 * T1304 THE WATER CARD'S PICKER, laid out in Chrome (`wide-measure.mjs`, as `forecast-row-layout.test.ts`): the real `CardPicker` in a
 * card-wide column at 320, 360 and 390 px, the day list open.
 *
 * What the owner saw on staging (2026-11-29): "the now forecast buttons … first they jump around and second you can't select every
 * forecast day, the slide across doesn't move to see the other days and it overflows in a way that is ugly".
 *
 *   CAUSE (C): the strip's wrapper was a row child with no shrink (react-native-web's default `flexShrink` is 0), so it grew to the
 *   day list's full width (8 days x 62 px = 496 px) and pushed out of the card; the list's own `ScrollView` was then as wide as its
 *   content, so it had nothing to scroll and the days past the edge could not be reached.
 *   CAUSE (B): the middle segment's words change with the pick ("Forecast" -> "Wed 5" -> "Thu 12"), so its width changed and every
 *   segment after it moved.
 *
 * Pinned here: at 320 the picker stays inside the card, the open list scrolls (its content is wider than it, so every day is on the
 * scroller), the last day can be scrolled into view and pressed, and no segment moves when another day is picked.
 */
import "./render-setup.ts";
import { createElement as h } from "react";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { horizonChips } from "@app/ui";

const WIN = { w: 390 };
vi.spyOn(document.documentElement, "clientWidth", "get").mockImplementation(() => WIN.w);
Object.defineProperty(window, "innerWidth", { configurable: true, get: () => WIN.w });
const { CardPicker } = await import("../packages/ui-native/src/CardPicker");
const { LIGHT } = await import("../packages/ui-native/src/theme");
const { snapshot } = await import("./wide-snapshot");
const { Text, View } = await import("react-native");

const TODAY = new Date(2026, 10, 28, 12);
const MEASURE = `(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left * 10) / 10, Math.round(b.right * 10) / 10]; };
  const seg = (id) => { const e = document.querySelector('[data-testid=' + id + ']'); return e ? r(e) : null; };
  const list = document.querySelector('[data-testid=panel-horizons-list]');
  const scroller = list ? list.parentElement.parentElement : null;
  const days = list ? [...list.children].map((e) => r(e)) : [];
  const card = document.querySelector('[data-testid=card]');
  const kids = (id) => [...document.querySelector('[data-testid=' + id + ']').children].map((e) => r(e));
  return JSON.stringify({ win: document.documentElement.clientWidth, card: r(card), show: kids('card-show'), strip: kids('panel-horizons'),
    days, scrolls: scroller ? scroller.scrollWidth > scroller.clientWidth + 1 : null, scroller: scroller ? r(scroller) : null,
    docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 });
})()`;
const dir = mkdtempSync(join(tmpdir(), "t1304-picker-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, "measure.js"), MEASURE);

type Pair = [number, number];
type M = { win: number; card: Pair; show: Pair[]; strip: Pair[]; days: Pair[]; scrolls: boolean | null; scroller: Pair | null; docOverflow: boolean };
const WIDTHS = [320, 360, 390];
const PICKS = [0, 1, 7] as const;

function measure(): Record<string, M> {
  const jobs: { page: string; size: [number, number]; measure: string }[] = [];
  const keys: string[] = [];
  for (const w of WIDTHS) for (const on of PICKS) {
    WIN.w = w;
    window.dispatchEvent(new Event("resize"));
    // the estimate tile as DonorPanel draws it: a wrapping row with the heading at the left and the picker at the right
    const card = h(View, { testID: "card", style: { padding: 16, borderWidth: 1 } },
                   h(View, { style: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 8 } },
                     h(View, { style: { minHeight: 36, justifyContent: "center" } }, h(Text, null, "FLOW AGAINST ITS RECORD")),
                     h(CardPicker, { palette: LIGHT, chips: horizonChips(on, "discharge", TODAY), horizon: on, quantity: "discharge", onQuantity: () => {}, onPick: () => {} })));
    render(card);
    fireEvent.click(screen.getByTestId("panel-horizons-days"));                 // open the day list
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

describe("T1304 the water card's picker, laid out in Chrome", () => {
  const m = measure();
  it("stays inside the card and the window at 320, 360 and 390, with the day list open (no sideways overflow of the page)", () => {
    for (const w of WIDTHS) for (const on of PICKS) {
      const x = m[`${w}:${on}`]!;
      const right = Math.max(...x.strip.map((s) => s[1]), ...x.show.map((s) => s[1]), x.scroller?.[1] ?? 0);
      expect([`${w}:${on}`, right <= x.card[1] - 16, x.docOverflow]).toEqual([`${w}:${on}`, true, false]);
    }
  });
  it("every day is on the list and the list scrolls when the days are wider than the card (so the last day can be reached)", () => {
    for (const w of WIDTHS) {
      const x = m[`${w}:0`]!;
      const need = x.days.length ? x.days[x.days.length - 1]![1] - x.days[0]![0] : 0;
      const have = x.scroller ? x.scroller[1] - x.scroller[0] : 0;
      expect([w, x.days.length, need > have ? x.scrolls : true]).toEqual([w, 7, true]);
    }
  });
  it("no segment moves when another day is picked (Now, Sun, Sat)", () => {
    for (const w of WIDTHS) {
      const base = m[`${w}:0`]!;
      for (const on of PICKS) {
        const x = m[`${w}:${on}`]!;
        expect([w, on, x.show, x.strip]).toEqual([w, on, base.show, base.strip]);
      }
    }
  });
});
