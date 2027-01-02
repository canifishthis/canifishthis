/**
 * (T1377) THE KEYBOARD OVER THE SEARCH LIST'S FOOT: Android draws edge-to-edge, so the keyboard sits over the sheet's lower
 * rows. The list's foot is padded by what the keyboard overlaps, so the last result scrolls up above it. No keyboard, or a
 * page the platform already shrank for it (the sheet's foot at or above the keyboard's top): no padding.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LIGHT } from "./theme";

let kb: number | null = null;
vi.mock("./keyboardTop", () => ({ useKeyboardTop: () => kb }));
const { SearchSheet } = await import("./SearchSheet");

afterEach(() => { cleanup(); vi.restoreAllMocks(); kb = null; });

const hit = (n: number) => ({ item: `gnis:${n}`, name: `Test Creek ${n}`, kind: "stream", matchedAs: null, pieces: 1, size: null,
                              areaHa: null, near: null });
const session = (size: string) => ({
  results: { waters: [1, 2, 3, 4, 5, 6, 7, 8].map(hit), places: [], pointers: [] }, gauges: [], typed: true, busy: false, failed: false,
  none: false, focus: null, town: { state: "idle" }, size,
}) as never;

/** the sheet drawn 100..800 down the window (a 700 px sheet), the keyboard's top at `top` */
function padAt(top: number | null, size = "full") {
  kb = top;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 100, width: 390, height: 700,
    right: 390, bottom: 800, x: 0, y: 100, toJSON: () => ({}) } as DOMRect);
  render(<SearchSheet open top={0} palette={LIGHT} session={session(size)} pick={{ selected: null, town: null } as never}
                      onAct={() => {}} onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
  const list = screen.getByTestId("search-list");
  const style = getComputedStyle(list.firstElementChild as Element).paddingBottom;
  return style;
}

describe("(T1377) the keyboard over the list's foot", () => {
  it("a keyboard whose top is 500 over a sheet ending at 800: the list's foot is 300 px higher", () => {
    expect(padAt(500)).toBe("300px");
  });
  it("no keyboard: no padding; a page already shrunk above the keyboard: none", () => {
    expect([padAt(null), (cleanup(), padAt(800)), (cleanup(), padAt(900))]).toEqual(["0px", "0px", "0px"]);
  });
});
