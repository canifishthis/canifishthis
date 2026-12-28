/**
 * (T2033) LARGE TEXT ON THE SPOTS PAGES: a long name never pushes Edit and ⋯ off the page; the words under the flow bar stand
 * under the bracket when they are wider than it; the visit's table never grows its words past its boxes; a spot's name takes a
 * second line in the list. Widths are laid out by a browser, not here: what is asserted is what each part asks of the layout.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { PixelRatio } from "react-native";
import type { SpotsMenuRow } from "@app/ui";
import { LegendRamp } from "./Chrome";
import { SpotRow } from "./SpotRow";
import { PageFrame } from "./spot/PageFrame";
import { flowRampStops, LIGHT } from "./theme";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const scale = (n: number) => vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(n);
const NAME = "Gravel bar below the second bridge, north side";

describe("(T2033) the page's top row", () => {
  it("the back link gives way, one line; Edit and the menu do not", () => {
    render(<PageFrame palette={LIGHT} back={{ text: NAME, onPress: () => {} }} editing={false} onEdit={() => {}} editLabel="Edit this visit"
                      onCancel={() => {}} onMore={() => {}} moreLabel="More" error={null} ask={null} saveLabel="Save" bars={[]}>{null}</PageFrame>);
    const shrink = (e: HTMLElement) => getComputedStyle(e).flexShrink;
    const words = screen.getByText(NAME);
    expect([shrink(screen.getByRole("button", { name: "Back" })), shrink(words), getComputedStyle(words).textOverflow]).toEqual(["1", "1", "ellipsis"]);
    expect([shrink(screen.getByRole("button", { name: "Edit this visit" })), shrink(screen.getByTestId("page-more").parentElement!)]).toEqual(["0", "0"]);
  });
});

describe("(T2033) the words under the flow bar", () => {
  /** the bar 200 px wide, so its bracket 100; the words `words` px */
  const top = (words: number) => {
    const r = render(<LegendRamp palette={LIGHT} stops={flowRampStops("light")} title="" low="Low" mid="normal for early Dec" high="High" />);
    const laidOut = (e: Element, width: number) => act(() => (e as unknown as { __reactLayoutHandler: (x: object) => void })
      .__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width, height: 13 } } }));
    laidOut(screen.getByTestId("legend-normal").parentElement!, 200);
    laidOut(screen.getByText("normal for early Dec"), words);
    const got = [screen.getByTestId("legend-normal").style.height, screen.getByTestId("legend-normal-words").style.top, screen.getByTestId("legend-normal-words").textContent];
    r.unmount();
    return got;
  };
  it("inside the bracket when they fit; whole under it when they do not", () => {
    expect([top(98), top(99)]).toEqual([["14px", "2px", "normal for early Dec"], ["5px", "7px", "normal for early Dec"]]);
  });
});

describe("(T2033) a spot's name in the list", () => {
  const row = { id: "a", title: NAME, lines: "Vedder River", photo: null, showLabel: "Show" } as unknown as SpotsMenuRow;
  const lines = (n: number) => {
    scale(n);
    const r = render(<SpotRow row={row} palette={LIGHT} onOpen={() => {}} onShow={() => {}} />);
    const clamp = getComputedStyle(screen.getByText(NAME)).getPropertyValue("-webkit-line-clamp") || "1";
    r.unmount();
    return clamp;
  };
  it("one line at the default size, two with larger text", () => {
    expect([lines(1), lines(1.15), lines(2)]).toEqual(["1", "2", "2"]);
  });
});
