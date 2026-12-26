/**
 * (T2014) THE RULES IN A LOW WINDOW (a phone's browser held sideways). The header (name, part, class, day, tabs) was fixed: of a screen
 * 320 px high the Skeena's rules had 23. In a low window it scrolls away with the page and only the four tabs stay.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { pageAccessNotices, type RegsPage } from "@app/core";
import { LIGHT } from "../theme";
import { WaterFrame } from "../WaterFrame";
import { RegsScreen } from "./RegsScreen";
import { createTabStore } from "./tabStore";
import vedder1010 from "./fixtures/vedder_1010.json";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./testing/sources";

const LAND = { kind: "banner", notices: pageAccessNotices([{ area: { tier: "no_access", name: "Coquitlam Watershed" }, share: 1 }], "part") } as const;
const LEAD = 154, GEAR = 900;
const size = (w: number, h: number) => act(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
  window.dispatchEvent(new Event("resize"));
});
const layout = vi.hoisted(() => ({ on: false }));
// react-native-web reads a view's layout from a ResizeObserver and offsetHeight, and measures through offsetTop; jsdom has none
vi.hoisted(() => {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    constructor(private cb: (e: { target: Element }[]) => void) {}
    observe(el: Element) { queueMicrotask(() => this.cb([{ target: el }])); }
    unobserve() {} disconnect() {}
  };
});
const idOf = (e: HTMLElement) => e.getAttribute("data-testid");
Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true,
  get(this: HTMLElement) { return !layout.on ? 0 : idOf(this) === "regs-top" ? LEAD : 40; } });
// every section starts GEAR px below the start of the page's own content
Object.defineProperty(HTMLElement.prototype, "offsetTop", { configurable: true,
  get(this: HTMLElement) { return !layout.on || idOf(this) === "regs-content" ? 0 : GEAR; } });
afterEach(() => { cleanup(); layout.on = false; vi.restoreAllMocks(); size(390, 844); });

function Fold() {
  const [open, setOpen] = useState(false);
  return <Pressable testID="fold" onPress={() => setOpen(true)}><Text>{open ? "open" : "shut"}</Text></Pressable>;
}
const mount = (store = createTabStore()) => render(
  <WaterFrame palette={LIGHT} face="regulations">
    <RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={vedder1010 as unknown as RegsPage} palette={LIGHT} store={store} access={LAND}
                actions={{ onSheet() {}, onBook() {} }} onDate={() => {}} gear={<Fold />} methods={<Text>methods</Text>} licence={<Text>licence</Text>} />
  </WaterFrame>);
const inScroll = (id: string) => screen.getByTestId("regs-scroll").contains(screen.getByTestId(id));
const TABS = ["Keep", "Gear", "Methods", "Licence"];

describe("the rules in a low window", () => {
  it("the name, the part, the day and the land note scroll with the page; the four tabs stay at its top", () => {
    size(740, 320);
    mount();
    expect([inScroll("regs-header"), inScroll("access-banner"), inScroll("regs-header-tabs")]).toEqual([true, true, true]);
    expect(within(screen.getByTestId("regs-header")).queryAllByRole("tab")).toEqual([]);
    expect(within(screen.getByTestId("regs-header-tabs")).getAllByRole("tab").map((t) => t.textContent)).toEqual(TABS);
    const stay = getComputedStyle(screen.getByTestId("regs-tabs-stay"));
    expect([stay.position, stay.top]).toEqual(["sticky", "0px"]);
  });
  it("an upright phone keeps its fixed header, tabs and all", () => {
    size(390, 844);
    mount();
    expect([inScroll("regs-header"), inScroll("access-banner")]).toEqual([false, false]);
    expect(within(screen.getByTestId("regs-header")).getAllByRole("tab").map((t) => t.textContent)).toEqual(TABS);
    expect([screen.queryByTestId("regs-top"), screen.queryByTestId("regs-tabs-stay")]).toEqual([null, null]);
  });
  it("a turned phone keeps what the reader opened, both ways", () => {
    size(390, 844);
    mount();
    fireEvent.click(screen.getByTestId("fold"));
    size(844, 390);
    expect([screen.getByTestId("fold").textContent, inScroll("regs-header")]).toEqual(["open", true]);
    size(390, 844);
    expect([screen.getByTestId("fold").textContent, inScroll("regs-header")]).toEqual(["open", false]);
  });
  it("a tab lands its section under the tabs: the header above it counts, and only where it scrolls", async () => {
    layout.on = true;
    const to = vi.fn();
    (HTMLElement.prototype as unknown as { scroll: unknown }).scroll = to;
    const store = createTabStore();
    const press = async (tab: string) => {
      await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
      fireEvent.click(screen.getByRole("tab", { name: tab }));
      return (to.mock.lastCall as [{ top: number }])[0].top;
    };
    size(740, 320);
    mount(store);
    expect([await press("Gear"), await press("Keep")]).toEqual([LEAD + GEAR + 2, LEAD]);
    size(390, 844);
    expect([await press("Gear"), await press("Keep")]).toEqual([GEAR + 2, 0]);
  });
});
