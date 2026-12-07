/**
 * (T1418, owner 2026-12-06 "C") THE WATER MAP AT A LARGE TEXT SIZE: from LABEL_SCALE (1.3x) up a phone's bar is a short card
 * under a map that keeps its share. The card: the part's name whole (never cut), ▼ / ▲ stacked full width (their words
 * never cut), "Show regulations", the satellite row, and a "More about this water" row that holds the parts, the where
 * line, the exit and the report. At the default size the bar is as before.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PixelRatio } from "react-native";
import type { ItemId, SectionId } from "@app/data";
import type { MapProps } from "@app/map";
import { openRegsFixture, openRegsFixtureWithLines, sectionNames } from "@app/data/release/node";
import { WATER_MAP_WORDS } from "@app/core";
import { LIGHT } from "../theme";

vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (_p: MapProps) => null,
}));
const { WaterMapView } = await import("./WaterMapView");

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const loader = openRegsFixture();
const sections = sectionNames(openRegsFixtureWithLines());
// the Coquitlam's mouth part: the owner's mock's water (Lowest part, Upstream, the tidal exit)
const COQ = "gnis:19986";
const coqMouth = () => sections.part(COQ, "coquitlam_river__mary_hill_bypass_bridge", "coquitlam_river__lougheed_highway_bridge");
const MAP = { at: { atlas: "a", basemap: "b" } as never, theme: "light", camera: { lon: -122, lat: 49, zoom: 8 }, view: "plain" };

const view = (item: string, part: number | null, listOpen = false) => (
  <WaterMapView loader={loader} item={item as ItemId} part={part} tapSid={null as SectionId | null} palette={LIGHT} listOpen={listOpen}
                map={MAP} onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />);
function mount(scale: number, part: number, listOpen = false) {
  vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(scale);
  return render(view(COQ, part, listOpen));
}
const ready = () => waitFor(() => expect(screen.getByTestId("water-map-name")).toBeTruthy(), { timeout: 20_000 });

describe("<WaterMapView> at a large text size (T1418 C)", () => {
  it("at the default size the bar is as before: no More row, the parts and exit in the bar, the name kept to two lines", async () => {
    mount(1, await coqMouth());
    await ready();
    expect({
      more: screen.queryByTestId("water-map-more-toggle"),
      parts: !!screen.queryByTestId("water-map-parts-toggle"),
      where: !!screen.queryByTestId("water-map-where"),
      exit: !!screen.queryByTestId("water-map-exit"),
      nameLines: screen.getByTestId("water-map-name").style.webkitLineClamp,
      pane: screen.queryByTestId("water-map-pane"),
    }).toEqual({ more: null, parts: true, where: true, exit: true, nameLines: "2", pane: null });
  });

  it("at 2x: the map keeps its share, the card holds the name whole, the steps stacked whole, Show regulations, More", async () => {
    mount(2, await coqMouth());
    await ready();
    const steps = screen.getByTestId("water-map-steps");
    const order = [...screen.getByTestId("water-map-bar").querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid"))
      .filter((t) => ["water-map-name", "water-map-steps", "water-map-regs", "water-map-more-toggle"].includes(t!));
    expect({
      pane: screen.getByTestId("water-map-pane").style.height,
      nameLines: screen.getByTestId("water-map-name").style.webkitLineClamp,
      steps: steps.style.flexDirection,
      stepLines: [screen.getByTestId("water-map-step-down").style.webkitLineClamp, screen.getByTestId("water-map-step-up").style.webkitLineClamp],
      stepWords: [screen.getByTestId("water-map-step-down").textContent, screen.getByTestId("water-map-step-up").textContent],
      order,
      more: screen.getByTestId("water-map-more-toggle").getAttribute("aria-label"),
      expanded: screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded"),
      hidden: [screen.queryByTestId("water-map-parts-toggle"), screen.queryByTestId("water-map-where"), screen.queryByTestId("water-map-exit")],
    }).toEqual({
      pane: "34%", nameLines: "", steps: "column", stepLines: ["", ""],
      stepWords: [WATER_MAP_WORDS.lowest, WATER_MAP_WORDS.up],
      order: ["water-map-name", "water-map-steps", "water-map-regs", "water-map-more-toggle"],
      more: "More about this water", expanded: "false", hidden: [null, null, null],
    });
  });

  it("More opens the parts row, the where line and the exit under the card; pressed again it closes", async () => {
    mount(2, await coqMouth());
    await ready();
    fireEvent.click(screen.getByTestId("water-map-more-toggle"));
    const more = screen.getByTestId("water-map-more");
    expect([screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded"),
            more.contains(screen.getByTestId("water-map-parts-toggle")), more.contains(screen.getByTestId("water-map-where")),
            more.contains(screen.getByTestId("water-map-exit"))]).toEqual(["true", true, true, true]);
    fireEvent.click(screen.getByTestId("water-map-more-toggle"));
    expect(screen.queryByTestId("water-map-more")).toBeNull();
  });

  it("another water opens with its More row shut (the view is not mounted again for it)", async () => {
    const r = mount(2, await coqMouth());
    await ready();
    fireEvent.click(screen.getByTestId("water-map-more-toggle"));
    expect(screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded")).toBe("true");
    r.rerender(view("gnis:8634", 0));
    await waitFor(() => expect(screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded")).toBe("false"), { timeout: 20_000 });
    expect(screen.queryByTestId("water-map-more")).toBeNull();
  });

  it("(T1140) a list of parts opened from a head opens More with it, and More stays open when the list is closed", async () => {
    mount(2, await coqMouth(), true);
    await waitFor(() => expect(screen.getByTestId("water-map-parts-list")).toBeTruthy(), { timeout: 20_000 });
    expect(screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
    await waitFor(() => expect(screen.queryByTestId("water-map-parts-list")).toBeNull());
    expect([screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded"), !!screen.queryByTestId("water-map-parts-toggle")])
      .toEqual(["true", true]);
  });

  it("C starts at 1.3x itself (the owner's \"from 1.3x\"); 1.25x is the default layout", async () => {
    mount(1.3, await coqMouth());
    await ready();
    expect(!!screen.queryByTestId("water-map-more-toggle")).toBe(true);
    cleanup(); vi.restoreAllMocks();
    mount(1.25, await coqMouth());
    await ready();
    expect(screen.queryByTestId("water-map-more-toggle")).toBeNull();
  });
});
