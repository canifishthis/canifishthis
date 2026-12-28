// (T344) the group's pages drawn: the first page's name and "1 of 2", every page in the pager, adjustable for a reader
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LIGHT } from "../theme";
import { Text } from "../Text";
import { SwipePages } from "./SwipePages";
import { SheetBody } from "./SheetBody";

afterEach(cleanup);
const said = () => [screen.getByTestId("swipe-title").textContent, screen.getByTestId("swipe-of").textContent];

describe("T344: a swipe block in a sheet", () => {
  it("draws each member's page, says where you are, and is one adjustable control", () => {
    const page = (k: "sp:LW" | "sp:MW", t: string) => ({ key: k, title: t, sub: null, blocks: [{ k: "head" as const, text: `About ${t}` }] });
    render(<SheetBody vm={{ key: "sp:WHITEFISH", title: "Whitefish", sub: null,
                            blocks: [{ k: "swipe", pages: [page("sp:LW", "Lake whitefish"), page("sp:MW", "Mountain whitefish")] }] }}
                      palette={LIGHT} onOpen={() => {}} />);
    expect([screen.getByTestId("swipe-title").textContent, screen.getByTestId("swipe-of").textContent]).toEqual(["Lake whitefish", "1 of 2"]);
    expect([screen.getByTestId("swipe-page-0").textContent, screen.getByTestId("swipe-page-1").textContent])
      .toEqual(["About Lake whitefish", "About Mountain whitefish"]);
    expect(screen.getByTestId("swipe-name").getAttribute("role")).toBe("slider");
  });

  // MUTATION: put the slider back on the whole pager -> an iPhone hides both pages inside it
  it("(T1977) only the name's row is the adjustable thing: the pages stand outside it, so a screen reader reads them", () => {
    render(<SwipePages titles={["Lake whitefish", "Mountain whitefish"]} palette={LIGHT}>{(i) => <Text>{`page ${i}`}</Text>}</SwipePages>);
    const slider = screen.getByRole("slider");
    expect([slider.textContent, slider.getAttribute("aria-label"), slider.tabIndex]).toEqual(["Lake whitefish1 of 2", "Lake whitefish", 0]);
    expect([0, 1].map((i) => screen.getByTestId(`swipe-page-${i}`).closest("[role=slider]"))).toEqual([null, null]);
    // the row holds the keyboard's focus, and its arrow keys still turn the page
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(said()).toEqual(["Mountain whitefish", "2 of 2"]);
  });

  it("(T1736) on the web a dot or an arrow key turns the page: a mouse and a keyboard do not swipe", () => {
    render(<SwipePages titles={["Lake whitefish", "Mountain whitefish"]} palette={LIGHT}>{(i) => <Text>{`page ${i}`}</Text>}</SwipePages>);
    fireEvent.keyDown(screen.getByTestId("swipe-pages"), { key: "ArrowRight" });
    const byKey = said();
    fireEvent.click(screen.getByTestId("swipe-dot-0"));
    expect([byKey, said()]).toEqual([["Mountain whitefish", "2 of 2"], ["Lake whitefish", "1 of 2"]]);
  });

  // MUTATION: name the page only at the end of a scroll (an event the web never sends) -> "Lake whitefish" over the second fish
  it("(T1736) the name follows the page in view as it scrolls", () => {
    render(<SwipePages titles={["Lake whitefish", "Mountain whitefish"]} palette={LIGHT}>{(i) => <Text>{`page ${i}`}</Text>}</SwipePages>);
    // jsdom measures nothing: the layout event react-native-web would send
    act(() => (screen.getByTestId("swipe-pages") as unknown as { __reactLayoutHandler: (e: object) => void })
      .__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 200 } } }));
    // page, its snapping wrapper, the content, the scroller
    const pager = screen.getByTestId("swipe-page-0").parentElement!.parentElement!.parentElement!;
    pager.scrollLeft = 300;
    fireEvent.scroll(pager);
    expect(said()).toEqual(["Mountain whitefish", "2 of 2"]);
  });
});
