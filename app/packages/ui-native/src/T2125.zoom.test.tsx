/**
 * (T2125, the owner's pick look-zoom A) A PHONE'S BROWSER AT 200 % ZOOM leaves 195 px: only the chosen tab at the bottom shows its name (every name
 * is still said), the rows of choices go on to a second line, and the search box has the whole row while it is open. Wider, nothing changes.
 */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Dimensions } from "react-native";
import { LIGHT } from "./theme";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import { TabRow } from "./PickRows";
import { FootTabs } from "./shell/FootTabs";
import { InfoTileGrid } from "./info/InfoTiles";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const both = <T,>(see: () => T): T[] => [195, 390].map((width) => {
  vi.spyOn(Dimensions, "get").mockReturnValue({ width, height: 422, scale: 1, fontScale: 1 });
  const got = see();
  cleanup();
  return got;
});
const tab = (key: string, fish?: "game" | "salmon") => ({ key, chip: key, label: key, on: key === "Flow", onPress: () => {}, ...(fish ? { fish } : {}) });

it("the bar at the bottom: one name in a very narrow window, all five said; five names on a normal phone", () => {
  expect(both(() => {
    render(<TabBar active="conditions" onChange={() => {}} palette={LIGHT} />);
    const tabs = screen.getAllByRole("tab");
    return [tabs.map((t) => t.textContent).filter(Boolean).length, tabs.map((t) => t.getAttribute("aria-label")).join(" ")];
  })).toEqual([[1, "Rules Conditions Facts Spots More"], [5, "Rules Conditions Facts Spots More"]]);
});

it("the map's own tabs: four go two by two and may be narrower than their sum; the row on a water's page wraps", () => {
  expect(both(() => {
    render(<FootTabs palette={LIGHT} testID="foot" label="x" tabs={["Flow", "Level", "Temp", "Change"].map((k) => tab(k))} />);
    render(<TabRow palette={LIGHT} testID="row" label="y" options={["Flow", "Level", "Change"].map((k) => tab(k))} />);
    const foot = getComputedStyle(screen.getByTestId("foot"));
    return [foot.flexWrap, foot.minWidth === "0px", getComputedStyle(screen.getByTestId("row")).flexWrap];
  })).toEqual([["wrap", true, "wrap"], ["nowrap", false, "nowrap"]]);
});

it("the answer boxes of Facts stand one in a row", () => {
  expect(both(() => {
    render(<InfoTileGrid palette={LIGHT} testID="grid" tiles={[{ key: "a", question: "Camping", answer: "In a BC Park", sub: null, modelled: false, label: "x" }]} />);
    return screen.getByTestId("info-tile-a").style.width === "100%";
  })).toEqual([true, false]);
});

it("the open search box takes the row up to the edge, also in a low window, where the map's buttons stand beside it", () => {
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(422);
  expect(both(() => {
    render(<TopBar palette={LIGHT} placeholder="Search" sync={null} open query="ch" onQuery={() => {}} onOpen={() => {}} onClose={() => {}} />);
    return parseInt(getComputedStyle(screen.getByTestId("top-bar")).right) < 40;
  })).toEqual([true, false]);
});
