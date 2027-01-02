/**
 * (T1418, owner 2026-12-06 "Fix both") SEARCH AT A LARGE TEXT SIZE, a picked water: its row scrolls to the list's top, so
 * its open action ("Open <water>") is in view and can be tapped; and the name breaks between words only (its longest
 * word sets how far it grows, `wholeWordScale`). (T2100) The scroll is at every size now.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { FlatList, PixelRatio } from "react-native";
import { SearchSheet } from "./SearchSheet";
import { pickedRow } from "./search/keys";
import { sheetRows } from "./search/rows";
import { CAPPED_SCALE, wholeWordScale } from "./type";
import { LIGHT } from "./theme";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const hit = (n: number) => ({ item: `gnis:${n}`, name: `Test Creek ${n}`, kind: "stream", matchedAs: null, pieces: 1, size: null,
                              areaHa: null, near: null });
const SESSION = {
  results: { waters: [1, 2, 3, 4, 5].map(hit), places: [], pointers: [] }, gauges: [], typed: true, busy: false, failed: false, none: false,
  focus: null, town: { state: "idle" }, size: "half",
} as never;
const PICK = { selected: { kind: "water", item: "gnis:4", name: "Test Creek 4" }, town: null } as never;

function scrolledAt(scale: number) {
  vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(scale);
  const to = vi.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
  render(<SearchSheet open top={0} palette={LIGHT} session={SESSION} pick={PICK} onAct={() => {}}
                      onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
  const calls = to.mock.calls.map((c) => c[0]);
  cleanup();
  vi.restoreAllMocks();
  return calls;
}

describe("(T1418) a picked water, (T2100) at every text size", () => {
  it("the picked row is the one holding the open action", () => {
    const rows = sheetRows({ selected: null, town: null } as never, SESSION);
    expect([rows.map((r) => r.key), pickedRow(rows, PICK), pickedRow(rows, { selected: null, town: null } as never)])
      .toEqual([["wh:5 named waters", "w:gnis:1", "w:gnis:2", "w:gnis:3", "w:gnis:4", "w:gnis:5"], 4, -1]);
  });

  it("the list scrolls the picked row to its top", () => {
    expect([scrolledAt(1), scrolledAt(1.3), scrolledAt(2)])
      .toEqual([1, 1.3, 2].map(() => [{ index: 4, viewPosition: 0, animated: false }]));
  });

  it("(T2100) a list that keeps its height is not moved under the reader", () => {
    const to = vi.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
    render(<SearchSheet open top={0} palette={LIGHT} session={{ ...(SESSION as object), size: "full" } as never} pick={PICK} onAct={() => {}}
                        onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
    expect(to).not.toHaveBeenCalled();
  });

  it("(T2105) beside the map in a wide window the picked row stays under the mouse", () => {
    const to = vi.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {}), was = document.documentElement.clientWidth;
    const wide = (w: number) => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w }); window.dispatchEvent(new Event("resize")); };
    wide(1280);
    render(<SearchSheet open top={0} palette={LIGHT} session={SESSION} pick={PICK} onAct={() => {}}
                        onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
    wide(was);
    expect(to).not.toHaveBeenCalled();
  });

  it("the scroll follows the picked ROW: another water at once, the same pick re-rendered never again", () => {
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
    const to = vi.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
    const sheet = (pick: unknown) => <SearchSheet open top={0} palette={LIGHT} session={SESSION} pick={pick as never} onAct={() => {}}
                                                  onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />;
    const r = render(sheet(PICK));
    r.rerender(sheet({ ...(PICK as object) }));                                                         // the same pick, a new object
    r.rerender(sheet({ selected: { kind: "water", item: "gnis:2", name: "Test Creek 2" }, town: null }));
    expect(to.mock.calls.map((c) => c[0].index)).toEqual([4, 2]);
  });

  it("the name grows only as far as its longest word fits its line: never broken inside a word", () => {
    // 290 px of line at 20 px: "Coquitlam" (9) fits at 2x; a 14-letter word is held to what fits; never under 1, never past 2
    expect([wholeWordScale("Coquitlam River", 20, 290), wholeWordScale("Similkameenish Creek", 20, 290),
            wholeWordScale("Coquitlam River", 20, 0), wholeWordScale("Abcdefghijklmnopqrstuvwxyz", 20, 200)])
      .toEqual([CAPPED_SCALE, 1.47, CAPPED_SCALE, 1]);
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
    render(<SearchSheet open top={0} palette={LIGHT} session={SESSION} pick={PICK} onAct={() => {}}
                        onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
    expect(screen.getAllByTestId("hit-name").map((e) => e.textContent)).toEqual([1, 2, 3, 4, 5].map((n) => `Test Creek ${n}`));
  });
});
