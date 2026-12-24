/**
 * (T1687) A LOW WINDOW (a phone's browser held sideways) AND A LONG TITLE. The map's buttons stood under the panel at the foot; a rule
 * whose title takes 16 lines pushed Done above the screen's top; and Tab went through the hidden map's buttons behind an open page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// react-native-web reads a view's layout from a ResizeObserver and offsetHeight; jsdom has neither
const H = vi.hoisted(() => ({ title: 23 }));
vi.hoisted(() => {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    constructor(private cb: (e: { target: Element }[]) => void) {}
    observe(el: Element) { queueMicrotask(() => this.cb([{ target: el }])); }
    unobserve() {} disconnect() {}
  };
});
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { Text, View } from "react-native";
import { MapRail } from "./MapRail";
import { Sheet } from "./Sheet";
import { TopBar } from "./TopBar";
import { TOP_BAR } from "./barParts";
import { LIGHT } from "./theme";
import { useInert } from "./inert.web";

Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true,
  get(this: HTMLElement) { return this.querySelector("[role=heading]") ? H.title : 40; } });
const size = (w: number, h: number) => act(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
  window.dispatchEvent(new Event("resize"));
});
beforeEach(() => { H.title = 23; });
afterEach(() => { cleanup(); size(390, 844); });

const me = { on: false, following: false, busy: false, notice: null, press: () => {}, dismiss: () => {} };
const rail = () => {
  const c = screen.getByTestId("map-rail-column"), bar = screen.getByRole("toolbar");
  return [c.style.top, getComputedStyle(bar).flexDirection];
};

describe("the map's buttons", () => {
  it("stand in a row beside the search field in a low window, and under it in a column in any other", () => {
    size(667, 375);
    render(<MapRail palette={LIGHT} onLayers={() => {}} me={me} top={60} />);
    expect(rail()).toEqual([`${TOP_BAR.top}px`, "row"]);
    size(390, 844);
    expect(rail()).toEqual(["68px", "column"]);
  });
  it("an upright phone stays as it is while its keyboard is open: only what is seen gets lower, not the page", () => {
    size(390, 844);
    const seen = Object.assign(new EventTarget(), { width: 390, height: 330, scale: 1 });
    vi.stubGlobal("visualViewport", seen);
    act(() => { window.dispatchEvent(new Event("resize")); });
    render(<MapRail palette={LIGHT} onLayers={() => {}} me={me} top={60} />);
    expect(rail()).toEqual(["68px", "column"]);
    vi.unstubAllGlobals();
  });
  it("a water's own map has no search field: the row starts at the map's top, as the column does", () => {
    size(667, 375);
    render(<MapRail palette={LIGHT} onLayers={() => {}} me={me} />);
    expect(rail()).toEqual(["8px", "row"]);
  });
  it("the search field leaves them their room", () => {
    const field = <TopBar palette={LIGHT} placeholder="Where to?" sync={null} open={false} query="" onQuery={() => {}} onOpen={() => {}} onClose={() => {}} />;
    size(667, 375);
    render(field);
    const right = () => screen.getByTestId("top-bar").style.right;
    // the row: its 16 px edge, two buttons of 44 px with their 3 hairlines, and the 8 px gap
    expect(right()).toBe("115px");
    size(390, 844);
    expect(right()).toBe(`${TOP_BAR.side}px`);
  });
});

describe("a sheet's title", () => {
  const sheet = (title: string) => <Sheet open onClose={() => {}} title={title} palette={LIGHT} scroll><Text>body</Text></Sheet>;
  it("past a fifth of the window scrolls with the text, and Done stays in the fixed row; a short one stays there too", async () => {
    size(320, 568);
    H.title = 368;
    render(sheet("No fishing for protected species: sixteen lines of them"));
    await waitFor(() => expect(screen.queryByTestId("sheet-tall-title")).not.toBeNull());
    const inRow = (e: HTMLElement) => screen.getByTestId("sheet-handle").contains(e);
    expect([inRow(screen.getByRole("heading")), inRow(screen.getByText("Done"))]).toEqual([false, true]);
    cleanup();
    H.title = 46;
    render(sheet("Bait ban"));
    await act(async () => {});
    expect([screen.queryByTestId("sheet-tall-title"), inRow(screen.getByRole("heading"))]).toEqual([null, true]);
  });
});

it("what is kept under an open page is inert, and is let go when the page closes", () => {
  function Kept({ on }: { on: boolean }) {
    const ref = useRef(null);
    useInert(ref, on);
    return <View ref={ref} testID="kept"><Text>map</Text></View>;
  }
  const r = render(<Kept on />);
  expect(screen.getByTestId("kept").hasAttribute("inert")).toBe(true);
  r.rerender(<Kept on={false} />);
  expect(screen.getByTestId("kept").hasAttribute("inert")).toBe(false);
});
