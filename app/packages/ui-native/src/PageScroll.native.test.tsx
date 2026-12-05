/**
 * (T1419) A FINGER ON A SMALL MAP HOLDS THE PAGE'S SCROLL; ONE ANYWHERE ELSE DOES NOT. Owner 2026-12-04: "i cant pan the map
 * around because it scrolls the page". The phone's scroll view takes a vertical drag from a map inside it, so the map wears
 * `usePageScrollHold` (through `MiniMap`) and the page turns its `scrollEnabled` off while a finger is on the map. The
 * phone's scroll view is stood in for by a div that shows its `scrollEnabled` and passes the touch handlers on: what is
 * pinned is the decision (when it holds, when it lets go); that it works in the phone's scroll view is the test bed's
 * `info-pan` scenario.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AppState, Text } from "react-native";
import { LIGHT } from "./theme";

vi.mock("react-native", async (orig) => {
  const rn = await orig<Record<string, unknown>>();
  return { ...rn, ScrollView: ({ children, scrollEnabled, onTouchEndCapture, onTouchCancelCapture, testID }: Record<string, unknown> & { children: never }) => (
    <div data-testid={testID as string} data-enabled={String(scrollEnabled !== false)}
         onTouchEndCapture={onTouchEndCapture as never} onTouchCancelCapture={onTouchCancelCapture as never}>{children}</div>) };
});
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
vi.mock("./PageScroll", async () => await import("./PageScroll.native"));
import waterViewsSrc from "./WaterViews.tsx?raw";
import conditionsSrc from "./ConditionsPanel.tsx?raw";
import addSpotSrc from "./add/AddSpot.tsx?raw";
import pageFrameSrc from "./spot/PageFrame.tsx?raw";
const { MiniMap } = await import("./MiniMap");
const { PageScroll, usePageScrollHold } = await import("./PageScroll.native");

afterEach(cleanup);
const finger = (id: number) => ({ identifier: id, clientX: 100, clientY: 100, pageX: 100, pageY: 100, target: null });
const page = () => render(
  <PageScroll testID="page">
    <Text>the words around the map</Text>
    <MiniMap at={{ atlas: "a", basemap: "b" } as never} palette={LIGHT} theme="light" hint="the map"
             camera={{ lat: 49, lon: -122, zoom: 9 } as never} />
  </PageScroll>);
const enabled = () => screen.getByTestId("page").getAttribute("data-enabled");
const down = (el: Element, ...ids: number[]) => act(() => { fireEvent.touchStart(el, { touches: ids.map(finger), changedTouches: ids.map(finger) }); });
const up = (el: Element, left: number[], ...gone: number[]) => act(() => { fireEvent.touchEnd(el, { touches: left.map(finger), changedTouches: gone.map(finger) }); });

describe("(T1419) the page's scroll and a small map", () => {
  it("is on until a finger is on the map; a finger on the words around it leaves it on", () => {
    page();
    expect(enabled()).toBe("true");
    down(screen.getByText("the words around the map"), 1);
    expect(enabled()).toBe("true");
    down(screen.getByText("the map"), 2);
    expect(enabled()).toBe("false");
  });

  it("comes back when the last finger is up, and not before (a pinch)", () => {
    page();
    const map = screen.getByText("the map");
    down(map, 1);
    down(map, 1, 2);
    up(map, [2], 1);
    expect(enabled()).toBe("false");
    up(map, [], 2);
    expect(enabled()).toBe("true");
  });

  it("comes back when the system cancels the touch", () => {
    page();
    const map = screen.getByText("the map");
    down(map, 1);
    act(() => { fireEvent.touchCancel(map, { touches: [], changedTouches: [finger(1)] }); });
    expect(enabled()).toBe("true");
  });
});

describe("(T1419) a hold never outlives its reason", () => {
  it("a map that unmounts while a finger is on it lets the page go (DonorMap remounts by key)", () => {
    const Gone = ({ show }: { show: boolean }) => (
      <PageScroll testID="page">{show ? <MiniMap at={{ atlas: "a", basemap: "b" } as never} palette={LIGHT} theme="light" hint="the map"
        camera={{ lat: 49, lon: -122, zoom: 9 } as never} /> : <Text>no map</Text>}</PageScroll>);
    const { rerender } = render(<Gone show />);
    down(screen.getByText("the map"), 1);
    expect(enabled()).toBe("false");
    rerender(<Gone show={false} />);
    expect(enabled()).toBe("true");
  });

  it("the app leaving the foreground (background or inactive) lets the page go", () => {
    let on: ((s: string) => void) | null = null;
    const add = vi.spyOn(AppState, "addEventListener").mockImplementation(((_t: string, cb: (s: string) => void) => { on = cb; return { remove() {} }; }) as never);
    page();
    down(screen.getByText("the map"), 1);
    expect(enabled()).toBe("false");
    act(() => { on?.("active"); });
    expect(enabled()).toBe("false");
    act(() => { on?.("inactive"); });
    expect(enabled()).toBe("true");
    down(screen.getByText("the map"), 1);
    act(() => { on?.("background"); });
    expect(enabled()).toBe("true");
    add.mockRestore();
  });

  it("outside a PageScroll the hook hands back nothing to hold with", () => {
    let got: object | null = null;
    const Probe = () => { got = usePageScrollHold(); return null; };
    render(<Probe />);
    expect(got).toEqual({});
  });
});

describe("(T1419) the pages that hold a small map scroll through PageScroll", () => {
  // A GUARD, not a behaviour test: it reads the page sources, so a plain ScrollView put back on one of these pages fails here
  // (the pages' own tests do not draw the phone's scroll view). Its mutation check is exactly that edit.
  // a plain ScrollView on these pages takes a map's drag again; the pages' own tests do not draw the phone's scroll view
  it.each([["WaterViews.tsx", waterViewsSrc], ["ConditionsPanel.tsx", conditionsSrc], ["add/AddSpot.tsx", addSpotSrc],
           ["spot/PageFrame.tsx", pageFrameSrc]])("%s has no plain ScrollView", (_file, src) => {
    expect(src).toMatch(/<PageScroll\b/);
    expect(src).not.toMatch(/<ScrollView\b/);
  });
});
