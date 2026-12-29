/**
 * (T1607 items 4 and 5, owner 2026-12-16) ON A DESKTOP the map's foot floats: no white strip under the chips ("desktop doesnt need white bar across
 * entire screen bottom"), and what stands over it (the open key, a mode's card) stands ABOVE the credits row, the open key at the right by the
 * attribution, so it never covers "Powered by Esri" (Esri's terms). A phone keeps the docked bar and the key at the left.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { creditsRowHeight } from "@app/map";
import { LayoutWidthContext } from "@app/ui";
import { Text } from "react-native";
import { DESK_KEY_OVER, FootLine, KeyOver, KeyRoomContext } from "./FootLine";
import { LIGHT } from "../theme";

afterEach(cleanup);
const at = (width: number, ui: React.ReactElement) => render(<LayoutWidthContext.Provider value={width}>{ui}</LayoutWidthContext.Provider>);
const style = (id: string) => getComputedStyle(screen.getByTestId(id));
/** jsdom reads an unset background as a transparent black */
const clear = (c: string) => /,\s*0\)$/.test(c);

describe("the foot on a desktop (T1607)", () => {
  it("the line has no strip on a desktop, and keeps its bar on a phone", () => {
    at(1280, <FootLine palette={LIGHT}><Text>chip</Text></FootLine>);
    expect([clear(style("foot-line").backgroundColor), style("foot-line").borderTopWidth]).toEqual([true, "0px"]);
    cleanup();
    at(390, <FootLine palette={LIGHT}><Text>chip</Text></FootLine>);
    expect(clear(style("foot-line").backgroundColor)).toBe(false);
  });
  it("the open key is at the right, over the credits row, on a desktop; at the left, in the foot, on a phone", () => {
    at(1280, <KeyOver card={<Text>card</Text>} />);
    expect(style("foot-over").alignItems).toBe("flex-end");
    expect(screen.getByTestId("foot-over").parentElement!.style.paddingBottom).toBe(`${creditsRowHeight()}px`);
    cleanup();
    at(390, <KeyOver card={<Text>card</Text>} />);
    expect(style("foot-over").alignItems).toBe("flex-start");
    expect(screen.getByTestId("foot-over").parentElement!.style.paddingBottom).toBe("");
  });
});

it("(T2125) on a small phone the open key takes the place of the days only where it would show less than its own colours; closed, they are back", () => {
  const foot = (overBar: number, open: boolean) => (
    <LayoutWidthContext.Provider value={360}><KeyRoomContext.Provider value={{ overBar }}>
      <KeyOver card={open ? <Text>card</Text> : undefined} fault={<Text>fault</Text>}><Text>days</Text></KeyOver>
    </KeyRoomContext.Provider></LayoutWidthContext.Provider>);
  const seen = [0, 40].map((more) => {
    const days = 150, r = render(foot(days + DESK_KEY_OVER + 10 + more, false));
    const body = screen.getByText("days").parentElement as unknown as { __reactLayoutHandler: (e: object) => void };
    act(() => body.__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height: days + 20 } } }));
    const words = [r.container.textContent];
    for (const open of [true, false]) { r.rerender(foot(days + DESK_KEY_OVER + 10 + more, open)); words.push(r.container.textContent); }
    r.unmount();
    return words;
  });
  expect(seen).toEqual([["days", "cardfault", "days"], ["days", "carddays", "days"]]);
});
