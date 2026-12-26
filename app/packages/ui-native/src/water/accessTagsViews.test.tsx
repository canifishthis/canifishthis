/**
 * (T1358) THE SAME TAGS ON EVERY VIEW, AND A FAILURE SHOWN. On the regs fixture release, one part of the Chilliwack, through
 * the app's own views: the Regulations view (`WaterScreen`) and the Conditions view (`WaterConditions`) draw the same chip
 * row and the same sentence — one hook, one row (the map-entries' join included). A release whose access-tags cannot be read
 * draws the failure line (core's words), never an empty header.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ItemId } from "@app/data";
import type { MapProps } from "@app/map";
import { openRegsFixtureWithLines } from "@app/data/release/node";
import { makeReleaseSource } from "@app/data/release";
import { ACCESS_TAGS_FAILED, type AccessTagsFile } from "@app/core";
import { LIGHT } from "../theme";
import { WaterViewsContext, type WaterViews } from "../ViewSwipe";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: (_: MapProps) => null }));
vi.mock("../ConditionsPanel", async (orig) => {
  const real = await orig<typeof import("../ConditionsPanel")>();
  const { Text, ScrollView } = await import("react-native");
  // (T1568) the panel's scrolling body holds the `lead` (the place, the parts line and the access tags), as the real one does
  return { ...real, ConditionsPanel: ({ lead }: { lead?: React.ReactNode }) => <ScrollView testID="panel"><Text>panel</Text>{lead}</ScrollView> };
});
const { WaterScreen } = await import("../WaterScreen");
const { WaterConditions } = await import("../WaterViews");

afterEach(cleanup);

const live = openRegsFixtureWithLines();
const source = makeReleaseSource(live);
const DAY = new Date(2026, 6, 15, 12);
const NOOP = () => {};
const ITEM = "gnis:8634" as ItemId;
const views: WaterViews = { views: ["regs", "conditions", "map"], on: "regs", onView: NOOP, onBack: NOOP, backLabel: "Map", close: NOOP,
                            closeLabel: "Map", swipe: null, bodySwipe: null, onParts: NOOP };

/** a release whose `accessTags()` answers `answer` (rows by (ord, pieces): the same chip + sentence for every part) */
const withTags = (answer: () => Promise<AccessTagsFile | null>) =>
  Object.assign(Object.create(Object.getPrototypeOf(live)), live, { accessTags: answer });
const FILE: AccessTagsFile = {
  handles: "", items: "",
  part: (ord, pieces) => ({ tags: [{ tier: "no_access", tag: "No public access", warn: true, areas: [] }],
                            text: `row ord ${ord} pieces ${pieces.join(",")}` }),
  section: () => ({ tags: [], text: "" }),
};

async function until(ok: () => boolean, ms = 30_000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error(`until: not settled:\n${document.body.textContent?.slice(0, 300)}`);
    await act(() => new Promise((d) => setTimeout(d, 20)));
  }
}
const regs = (l: unknown) => <WaterViewsContext.Provider value={views}><WaterScreen source={source} loader={l as never} item={ITEM}
  part={1} day={DAY} palette={LIGHT} /></WaterViewsContext.Provider>;
const cond = (l: unknown) => <WaterViewsContext.Provider value={views}><WaterConditions source={source} loader={l as never} item={ITEM}
  tapSid={null} part={1} palette={LIGHT} /></WaterViewsContext.Provider>;

describe("(T1358) the Regulations view and the Conditions view draw the same tags", () => {
  it("one part, both views: the same chip and the same sentence, whole", async () => {
    const l = withTags(async () => FILE);
    const seen: string[] = [];
    for (const ui of [regs(l), cond(l)]) {
      render(ui);
      await until(() => !!screen.queryByTestId("access-tags"));
      fireEvent.click(screen.getByTestId("access-tags"));
      expect(screen.getAllByTestId("access-tag-warn").map((e) => e.textContent)).toEqual(["No public access"]);
      seen.push(screen.getByTestId("access-text").textContent!);
      cleanup();
    }
    // the Chilliwack's part 1 on the fixture: its own ord and its one piece, as both views pass `entries` to the lookup
    expect(seen[0]).toBe("row ord 11268 pieces 1");
    expect(seen[1]).toBe(seen[0]);
  }, 60_000);

  it("(T1568, owner 2026-12-14) on the Conditions view the tags scroll with the page; they are not pinned over it", async () => {
    // the owner's phone: the pinned head (back, tabs, name, parts line, chip) took a third of the screen and hid the chart's top
    // band under it. Pinned is OUTSIDE the scrolling element; this view's chip row sits inside it. (Rules still pins its own.)
    const scrolls = (el: HTMLElement | null) => { for (let a = el; a; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowY)) return true; return false; };
    render(cond(withTags(async () => FILE)));
    await until(() => !!screen.queryByTestId("access-tags"));
    expect(scrolls(screen.getByTestId("access-tags"))).toBe(true);
    expect(screen.getByTestId("water-frame-header").contains(screen.getByTestId("access-tags"))).toBe(false);
    cleanup();
    render(regs(withTags(async () => FILE)));
    await until(() => !!screen.queryByTestId("access-tags"));
    expect(scrolls(screen.getByTestId("access-tags"))).toBe(false);
  }, 60_000);

  it("a file that cannot be read: one plain line in the chip area with Try again (T1976), on both views", async () => {
    const l = withTags(async () => { throw new Error("access-tags: bad header"); });
    for (const ui of [regs(l), cond(l)]) {
      render(ui);
      await until(() => !!screen.queryByTestId("access-failed"));
      expect(screen.getByTestId("access-failed").textContent).toBe(`⚠${ACCESS_TAGS_FAILED}Try again`);
      expect(within(screen.getByTestId("access-failed")).getByRole("button", { name: "Try again" })).toBeTruthy();
      expect(screen.queryByTestId("access-tags")).toBeNull();
      cleanup();
    }
  }, 60_000);
});
