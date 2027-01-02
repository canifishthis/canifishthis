/**
 * (T1377) THE SAME ON A PHONE: there `windowRect` has no answer now (`windowRect.native.ts`), so the sheet's box is asked of the
 * native side (`measureInWindow`). A sheet ending at 800 under a keyboard whose top is 500: the list's foot is 300 px higher.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { LIGHT } from "./theme";

vi.mock("./windowRect", () => ({ windowRect: () => undefined }));
vi.mock("./keyboardTop", () => ({ useKeyboardTop: () => 500 }));
const { SearchSheet } = await import("./SearchSheet");

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const hit = (n: number) => ({ item: `gnis:${n}`, name: `Test Creek ${n}`, kind: "stream", matchedAs: null, pieces: 1, size: null,
                              areaHa: null, near: null });

describe("(T1377) the keyboard over the list's foot, measured natively", () => {
  it("the sheet's own measureInWindow gives the overlap", async () => {
    // react-native-web's measureInWindow answers a task later from the element's box: the box stands in for the native side's
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 100, width: 390, height: 700,
      right: 390, bottom: 800, x: 0, y: 100, toJSON: () => ({}) } as DOMRect);
    render(<SearchSheet open top={0} palette={LIGHT} pick={{ selected: null, town: null } as never} onAct={() => {}}
                        session={{ results: { waters: [1, 2, 3].map(hit), places: [], pointers: [] }, gauges: [], typed: true, busy: false,
                                   failed: false, none: false, focus: null, town: { state: "idle" }, size: "full" } as never}
                        onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(getComputedStyle(screen.getByTestId("search-list").firstElementChild as Element).paddingBottom).toBe("300px");
  });
  it("the keyboard comes while the sheet still slides up, its whole height lower: the foot is the same 300 px, not 1,000", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const y = this.closest("[data-testid^='search-sheet-']") ? 800 : 100;
      return { left: 0, top: y, width: 390, height: 700, right: 390, bottom: y + 700, x: 0, y, toJSON: () => ({}) } as DOMRect;
    });
    render(<SearchSheet open top={0} palette={LIGHT} pick={{ selected: null, town: null } as never} onAct={() => {}}
                        session={{ results: { waters: [1, 2, 3].map(hit), places: [], pointers: [] }, gauges: [], typed: true, busy: false,
                                   failed: false, none: false, focus: null, town: { state: "idle" }, size: "full" } as never}
                        onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(getComputedStyle(screen.getByTestId("search-list").firstElementChild as Element).paddingBottom).toBe("300px");
  });
});
