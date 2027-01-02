/**
 * GOING BACK TO A WATER LANDS WHERE THE READER LEFT IT: its Rules from another water, its Conditions after a gauge's own page. jsdom lays nothing out, so
 * how a page that grows is followed (where the iPhone stood at the top) is `goToPlace`'s own test below; the Rules test alone passes without it.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import { openRegsFixture } from "@app/data/release/node";
import { LIGHT } from "./theme";
import { WaterScreen } from "./WaterScreen";
import { WaterConditions } from "./WaterViews";
import { useRememberedScroll } from "./rememberedScroll";
import { forgetRegsScroll, goToPlace, recallRegsScroll, rememberRegsScroll } from "./regs/scrollMemory";

const A = "gnis:8634" as ItemId, B = "gnis:3062" as ItemId, LOADED = { timeout: 20_000 } as const;
/** the fixture holds one water; the regs release beside it holds both */
const both = () => { const f = makeFixtureSource(); return Object.assign(Object.create(f), { water: async (item: ItemId) => ({ ...(await f.water(A))!, item, name: item === A ? "Chilliwack River" : "Vedder River" }) }) as typeof f; };
const scrolled = Element.prototype.scroll;
beforeEach(() => {
  forgetRegsScroll();
  Element.prototype.scroll = function (this: Element, o?: number | ScrollToOptions) { this.scrollTop = (o as ScrollToOptions).top ?? 0; } as never;
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); Element.prototype.scroll = scrolled; });
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const scrollTo = (el: HTMLElement, y: number) => act(() => { el.scrollTop = y; fireEvent.scroll(el); });

it("Rules: a second water starts at its top, and back on the first it is where it was", async () => {
  const source = both(), loader = openRegsFixture(), day = new Date(2026, 9, 10, 12);
  const tree = (item: ItemId) => <WaterScreen source={source} item={item} palette={LIGHT} loader={loader} day={day} part={0} />;
  const page = () => screen.getByTestId("regs-scroll"), name = () => document.body.textContent ?? "";
  const r = render(tree(A));
  await waitFor(() => page(), LOADED);
  await wait(300);
  const first = name();
  scrollTo(page(), 900);
  r.rerender(tree(B));
  await waitFor(() => { page(); expect(name()).not.toBe(first); }, LOADED);
  await wait(300);
  const second = page().scrollTop;
  r.rerender(tree(A));
  // jsdom lays nothing out: the page waits its 3 s to be tall enough
  await waitFor(() => expect([second, page().scrollTop]).toEqual([0, 900]), { timeout: 8_000 });
}, 60_000);

it("Conditions: made anew, it goes back to where the reader was; another water starts at its top", async () => {
  const source = both(), loader = openRegsFixture();
  const open = async (item: ItemId) => {
    const r = render(<WaterConditions source={source} item={item} part={0} tapSid={null} palette={LIGHT} loader={loader} />);
    const el = () => { let n: HTMLElement | null = screen.getByTestId("river-page"); while (n && !/auto|scroll/.test(getComputedStyle(n).overflowY)) n = n.parentElement; return n!; };
    await waitFor(() => el(), LOADED);
    await wait(3_500);
    return { r, el };
  };
  const one = await open(A);
  scrollTo(one.el(), 700);
  one.r.unmount();
  const other = await open(B), top = other.el().scrollTop;
  other.r.unmount();
  const again = await open(A);
  // the test's own 700 (not a release's number)
  expect([top, again.el().scrollTop]).toEqual([0, 700]);
}, 60_000);

it("Conditions: its place is gone to once: a step to another part and back leaves the page where it stands, and a slow first answer does not lose it", () => {
  vi.useFakeTimers();
  try {
    rememberRegsScroll("part 0", 700);
    const went: number[] = [], box = { scrollTo: ({ y }: { y: number }) => { went.push(y); } };
    const h = renderHook(({ k }) => useRememberedScroll(k), { initialProps: { k: "part 0" } });
    vi.advanceTimersByTime(10_000);   // nothing drawn yet
    const before = went.length;
    h.result.current.el.current = box as never;
    h.result.current.onLayout({ nativeEvent: { layout: { height: 500 } } } as never);
    h.result.current.onContentSizeChange(0, 2_000);
    vi.advanceTimersByTime(100);
    h.result.current.track(700);
    vi.advanceTimersByTime(200);
    h.result.current.track(0);
    h.rerender({ k: "part 1" });
    h.result.current.track(5);
    h.rerender({ k: "part 0" });
    vi.advanceTimersByTime(5_000);
    // the test's own 700 (not a release's number)
    expect([before, went, recallRegsScroll("part 1")]).toEqual([0, [700], { y: 5 }]);
  } finally { vi.useRealTimers(); }
});

it("a page that grows is followed from the first frame, a part of a point short is there, and a reader who moves it keeps it", () => {
  vi.useFakeTimers();
  try {
    const run = (heights: readonly number[], moved?: number) => {
      const went: number[] = [], now = { contentH: 0, viewH: 500, scrollY: 0 };
      let done = 0;
      const stop = goToPlace(900, { read: () => now, go: (y) => { went.push(y); now.scrollY = Math.min(y, Math.max(0, now.contentH - 500)); }, going: () => true, done: () => { done += 1; } });
      for (const h of heights) { now.contentH = h; vi.advanceTimersByTime(100); }
      if (moved !== undefined) { now.scrollY = moved; vi.advanceTimersByTime(100); }
      const early = done;
      vi.advanceTimersByTime(5_000);
      stop();
      return { went, early, done, at: now.scrollY };
    };
    // heights and places of this test alone
    expect([run([700, 700, 1000, 2000, 2000]), run([1399.6, 1399.6]), run([800, 800], 50), run([800, 800])]).toEqual([
      { went: [200, 500, 900], early: 1, done: 1, at: 900 },
      { went: [899.5999999999999], early: 1, done: 1, at: 899.5999999999999 },
      { went: [300], early: 1, done: 1, at: 50 },
      { went: [300], early: 0, done: 1, at: 300 }]);
  } finally { vi.useRealTimers(); }
});
