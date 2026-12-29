/**
 * T915 (owner 2026-11-19: "make calendar popup look better on desktop (good for mobile but desktop doesnt like mobile
 * popup)") — the browser's "Which day?": the phone's bottom sheet on a phone and a narrow window, exactly as before; at
 * the desktop layout class (>= 1280) a popover card hung under the button that opened it. Escape, a click outside and
 * Done close it, focus goes back to the button, and the keyboard starts on the chosen day.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Dimensions } from "react-native";
import { dayRange, setFailureSink } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { DaySheet } from "./DaySheet";
import { LIGHT } from "../theme";

const NOW = new Date(2026, 10, 19, 9, 30);
const RANGE = dayRange(NOW, null);

let button: HTMLElement;
beforeEach(() => {
  // the page's date pill, where a desktop page draws it (jsdom lays nothing out: its box is given)
  button = document.createElement("div");
  button.setAttribute("data-testid", "regs-date");
  button.tabIndex = 0;
  button.getBoundingClientRect = () => ({ left: 300, top: 100, width: 120, height: 44, right: 420, bottom: 144, x: 300, y: 100, toJSON: () => ({}) });
  document.body.appendChild(button);
});
afterEach(() => { cleanup(); button.remove(); });

function mount(width: number | null, open = true) {
  const onClose = vi.fn(), onDay = vi.fn();
  const el = (o: boolean) => {
    const sheet = <DaySheet open={o} onClose={onClose} palette={LIGHT} day={null} onDay={onDay} range={RANGE} now={NOW} anchor="regs-date" />;
    return width === null ? sheet : <LayoutWidthContext.Provider value={width}>{sheet}</LayoutWidthContext.Provider>;
  };
  const r = render(el(open));
  return { onClose, onDay, close: () => r.rerender(el(false)), reopen: () => r.rerender(el(true)), unmount: r.unmount };
}

describe("T915: the day calendar on the web", () => {
  it("a phone and a narrow window keep the bottom sheet (no provider, 390, 900, 1279)", () => {
    for (const w of [null, 390, 900, 1279]) {
      mount(w);
      expect([w, !!screen.queryByTestId("sheet-panel"), !!screen.queryByTestId("day-popover")]).toEqual([w, true, false]);
      cleanup();
    }
  });

  it("(T1707) a window too low for the whole sheet scrolls the calendar under its title row; a tall one does not", () => {
    const scrolls = (h: number) => {
      const win = vi.spyOn(Dimensions, "get").mockReturnValue({ width: 844, height: h, scale: 1, fontScale: 1 });
      mount(844);
      const body = screen.queryByTestId("sheet-scroll");
      const said = [h, !!body, !!body?.querySelector('[data-testid="day-calendar"]'), !!body?.contains(screen.getByLabelText("Done"))];
      cleanup(); win.mockRestore();
      return said;
    };
    expect([390, 529, 530, 844].map(scrolls)).toEqual([[390, true, true, false], [529, true, true, false], [530, false, false, false], [844, false, false, false]]);
  });

  it("desktop: a square card under the button, its left edge on the button's, the app's lift; no scrim, no sheet", () => {
    mount(1440);
    expect(screen.queryByTestId("sheet-panel")).toBeNull();
    const card = screen.getByTestId("day-popover");
    const st = getComputedStyle(card);
    expect([st.position, st.top, st.left, st.width]).toEqual(["absolute", "150px", "300px", "344px"]);
    expect(card.style.boxShadow || st.boxShadow).toContain("3px 3px 0");
    expect(card.getAttribute("style")).not.toMatch(/radius/);
    expect(card.textContent).toContain("Which day?");
    expect(card.querySelector('[data-testid="day-calendar"]')).not.toBeNull();
    // the area outside the card is clear (it only listens for the click that closes it)
    expect(getComputedStyle(screen.getByTestId("day-popover-outside")).backgroundColor).toMatch(/^(|transparent|rgba\(0, 0, 0, 0\))$/);
  });

  it("near the window's right edge the card stays inside the window", () => {
    button.getBoundingClientRect = () => ({ left: 900, top: 100, width: 120, height: 44, right: 1020, bottom: 144, x: 900, y: 100, toJSON: () => ({}) });
    mount(1440);                                        // jsdom's window: 1024 wide
    expect(getComputedStyle(screen.getByTestId("day-popover")).left).toBe(`${1024 - 344 - 16}px`);
  });

  it("the keyboard starts on the chosen day, and the click-outside area is no tab stop", async () => {
    mount(1440);
    await act(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    const cell = screen.getByRole("button", { name: "Thursday, November 19, today, chosen" });
    expect(document.activeElement).toBe(cell);
    expect(screen.getByTestId("day-popover-outside").getAttribute("tabindex")).toBe("-1");
  });

  it("Escape, a click outside and Done each close it", () => {
    const { onClose } = mount(1440);
    act(() => { fireEvent.keyUp(document, { key: "Escape" }); });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId("day-popover-outside"));
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("(T2102, owner 2026-12-28 \"Close it\") a day pressed closes it, phone and desktop; Day before, Today, Day after, a month and an arrow key keep it open", () => {
    for (const w of [390, 1440]) {
      const { onClose, onDay } = mount(w);
      const press = (name: string) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });
      for (const n of ["One day earlier", "Back to today", "One day later", "Previous month", "Next month"]) press(n);
      act(() => { fireEvent.keyDown(screen.getByRole("button", { name: "Thursday, November 19, today, chosen" }), { key: "ArrowRight" }); });
      expect([w, onDay.mock.calls.length, onClose.mock.calls.length]).toEqual([w, 4, 0]);
      press("Saturday, November 21");
      expect([w, (onDay.mock.lastCall![0] as Date).getDate(), onClose.mock.calls.length]).toEqual([w, 21, 1]);
      cleanup();
    }
  });

  it("(T2102) desktop: the second press of a double click on a day never reaches the page under the popover", async () => {
    mount(1440);
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Saturday, November 21" })); });
    // jsdom has no hit test: that the cover spans the window, over the page, and takes presses is what it can show
    const st = getComputedStyle(screen.getByTestId("day-second-press"));
    expect([st.position, st.top, st.right, st.bottom, st.left, st.zIndex]).toEqual(["fixed", "0px", "0px", "0px", "0px", "50"]);
    expect(st.pointerEvents).not.toBe("none");
    await waitFor(() => expect(screen.queryByTestId("day-second-press")).toBeNull(), { timeout: 3000 });
  });

  it("(T2102) a day pressed: the page draws its button again for the new day, and the focus goes to the new one", async () => {
    const { close } = mount(1440);
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Saturday, November 21" })); });
    act(() => close());
    await act(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    const again = button.cloneNode(true) as HTMLElement;
    again.getBoundingClientRect = button.getBoundingClientRect;
    button.replaceWith(again); button = again;
    expect(document.activeElement).toBe(document.body);
    await waitFor(() => expect(document.activeElement).toBe(again), { timeout: 3000 });
  });

  it("(T2102) the focus kept on the button ends with the page, at the next opening, and at the reader's next press", async () => {
    const later = () => act(() => new Promise((r) => setTimeout(r, 350)));
    for (const [end, back] of [["nothing", true], ["the page goes", false], ["opened again", false], ["a press", false], ["a second press", true]] as const) {
      button.blur();                                     // else the sheet's own dialog gives the focus back as it goes
      const { close, reopen, unmount } = mount(390);
      act(() => { fireEvent.click(screen.getByRole("button", { name: "Saturday, November 21" })); });
      act(() => close());
      await later();
      const cover = document.createElement("div");
      cover.setAttribute("data-testid", "day-second-press");
      document.body.appendChild(cover);
      if (end === "the page goes") unmount();
      if (end === "opened again") { act(() => reopen()); act(() => close()); await later(); }
      if (end === "a press") fireEvent.pointerDown(document.body);
      if (end === "a second press") fireEvent.pointerDown(cover);
      const focus = vi.spyOn(button, "focus");
      (document.activeElement as HTMLElement | null)?.blur();
      await later();
      expect([end, focus.mock.calls.length > 0]).toEqual([end, back]);
      focus.mockRestore(); cover.remove(); cleanup();
    }
  });

  it("closed, focus goes back to the button that opened it", async () => {
    const { close } = mount(1440);
    act(() => close());
    await act(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    expect(document.activeElement).toBe(button);
  });

  it("no button on the page: the card is still drawn, and the failure is reported", () => {
    button.remove();
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    try {
      mount(1440);
      expect(screen.getByTestId("day-popover")).toBeTruthy();
      // a resize while it is open measures again: still one report, not one per resize
      // (react-native-web's window size is the root element's client box)
      const size = (w: number) => act(() => {
        Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
        window.dispatchEvent(new Event("resize"));
      });
      try { size(1500); size(1600); } finally {
        delete (document.documentElement as { clientWidth?: number }).clientWidth;   // jsdom's own again
        window.dispatchEvent(new Event("resize"));
      }
      expect(seen.map(String)).toEqual([expect.stringContaining('day popover: its button "regs-date" is not on the page')]);
    } finally { undo(); }
  });
});
