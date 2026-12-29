/**
 * (T1630) THE DESK SPLIT: at the desktop class a named water's card is a column with its Map pane beside it. Its shape (`deskSplit.ts`),
 * and the window's class under a pane (`useWindowClass`): the card pane is laid out by its own 520 px (the phone's arrangement) while what
 * belongs to the window keeps the desktop's look (T1607 item 6: the header is plain on a desktop, never the phone's tint).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LayoutWidthContext, useLayoutClass, useWindowClass, WindowWidthContext } from "@app/ui";
import { Text } from "react-native";
import { WaterFrame } from "./WaterFrame";
import { LIGHT } from "./theme";
import { DESK_CARD, DESK_SPLIT, deskCardWidth, deskSplitShape } from "./shell/deskSplit";

afterEach(cleanup);
const ALL = ["regs", "conditions", "info", "map"] as const;
const dom = (hex: string) => { const e = document.createElement("div"); e.style.backgroundColor = hex; return e.style.backgroundColor; };

describe("(T1630) the desk split's shape", () => {
  it("a window from 1100 wide splits (T2105: an iPad held upright, 1032, does not), and only a water with a Map", () => {
    expect([1280, 1180, 1100, 1099, 1032, 390].map((w) => deskSplitShape(w, ALL))).toEqual(["left", "left", "left", null, null, null]);
    expect(deskSplitShape(1280, ["regs", "conditions", "info"])).toBeNull();
  });
  it("builds the owner's pick A (the card a 520 px column at the left); half is half the window", () => {
    expect(DESK_SPLIT).toBe("left");
    expect([deskCardWidth(1280, "left"), deskCardWidth(1920, "right"), deskCardWidth(1280, "half"), deskCardWidth(1441, "half")])
      .toEqual([DESK_CARD.width, DESK_CARD.width, 640, 721]);
  });
});

describe("(T1630) a pane's class and the window's", () => {
  function Probe() { return <Text testID="probe">{`${useLayoutClass()} ${useWindowClass()}`}</Text>; }
  it("no pane: the window's class is the layout's; a pane: its own room, the window's class kept", () => {
    render(<LayoutWidthContext.Provider value={1440}><Probe /></LayoutWidthContext.Provider>);
    expect(screen.getByTestId("probe").textContent).toBe("desktop desktop");
    cleanup();
    render(<LayoutWidthContext.Provider value={1440}><WindowWidthContext.Provider value={1440}>
      <LayoutWidthContext.Provider value={520}><Probe /></LayoutWidthContext.Provider></WindowWidthContext.Provider></LayoutWidthContext.Provider>);
    expect(screen.getByTestId("probe").textContent).toBe("phone desktop");
  });
  it("the card pane's header is plain in a desktop window, though the pane is a phone's width", () => {
    render(<WindowWidthContext.Provider value={1440}><LayoutWidthContext.Provider value={520}>
      <WaterFrame palette={LIGHT} face="regulations"><Text>body</Text></WaterFrame></LayoutWidthContext.Provider></WindowWidthContext.Provider>);
    expect(getComputedStyle(screen.getByTestId("water-frame-header")).backgroundColor).not.toBe(dom(LIGHT.tint));
    cleanup();
    render(<LayoutWidthContext.Provider value={520}><WaterFrame palette={LIGHT} face="regulations"><Text>body</Text></WaterFrame></LayoutWidthContext.Provider>);
    expect(getComputedStyle(screen.getByTestId("water-frame-header")).backgroundColor).toBe(dom(LIGHT.tint));
  });
});
