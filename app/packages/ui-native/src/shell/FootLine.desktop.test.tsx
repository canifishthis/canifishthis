/**
 * (T1607 items 4 and 5, owner 2026-12-16) ON A DESKTOP the map's foot floats: no white strip under the chips ("desktop doesnt need white bar across
 * entire screen bottom"), and what stands over it (the open key, a mode's card) stands ABOVE the credits row, the open key at the right by the
 * attribution, so it never covers "Powered by Esri" (Esri's terms). A phone keeps the docked bar and the key at the left.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { creditsRowHeight } from "@app/map";
import { LayoutWidthContext } from "@app/ui";
import { Text } from "react-native";
import { FootLine, KeyOver } from "./FootLine";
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
