/**
 * (T2098) A page that opens at its last block (`useKeepInView`): after a visit is added, the spot's page stands at its visits.
 * MUTATION: the `keep` flag never cleared (the page jumps back under the reader's finger when the forecast lands); the end of the page
 * not counted (a phone is asked for a place past the end).
 */
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { lastBlockTop, useKeepInView } from "./useKeepInView";

const open = (on = true) => {
  const h = renderHook(({ on: x }) => useKeepInView(x, 40), { initialProps: { on } }), scrollTo = vi.fn();
  const v = h.result.current!;
  v?.scroll.ref({ scrollTo } as never);
  const size = (height: number) => ({ nativeEvent: { layout: { height } } }) as never;
  return { ...h, v, at: () => scrollTo.mock.calls.map(([to]) => (to as { y: number }).y), window: (n: number) => v.scroll.onLayout(size(n)), block: (n: number) => v.onBlockLayout(size(n)),
           page: (n: number) => v.scroll.onContentSizeChange(0, n), scrolled: (y: number) => v.scroll.onScroll({ nativeEvent: { contentOffset: { y } } } as never) };
};

describe("useKeepInView", () => {
  it("the block's top, or the page's end when the block is short, never above the start", () => {
    expect([lastBlockTop(2000, 900, 40, 600), lastBlockTop(2000, 300, 40, 600), lastBlockTop(500, 300, 40, 600)]).toEqual([1060, 1400, 0]);
  });
  it("goes there when every size is known, again when the page grows over it, and leaves a page the reader scrolled", () => {
    const p = open();
    p.window(600); p.block(900);
    expect(p.at()).toEqual([]);
    p.page(2000); p.scrolled(1060.4);
    p.page(2400);
    expect(p.at()).toEqual([1060, 1460]);
    p.scrolled(1200); p.page(2600);
    expect(p.at()).toEqual([1060, 1460]);
  });
  it("off ends it for good: an edit opened on the page, then closed, does not move it", () => {
    const p = open();
    p.window(600); p.block(900); p.page(2000);
    p.rerender({ on: false });
    expect(p.result.current).toBeNull();
    p.rerender({ on: true });
    p.page(3000);
    expect(p.at()).toEqual([1060]);
    expect(open(false).v).toBeNull();
  });
});
