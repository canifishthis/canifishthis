/**
 * (T1418, owner 2026-12-06 "C") THE WATER MAP AT A LARGE TEXT SIZE: from LABEL_SCALE (1.3x) up a phone's bar is a short card
 * under a map that keeps its share. The card: ▼ / ▲ stacked full width (their words never cut; the mouth's lower step reads
 * "Flows into <water>", T1483), "Show regulations", the satellite row, and a "More about this water" row that holds the parts
 * and the report (the part's name is the top bar's, no longer the card's). At the default size the bar is as before.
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
const ready = () => waitFor(() => expect(screen.getByTestId("water-map-regs")).toBeTruthy(), { timeout: 20_000 });

describe("<WaterMapView> at a large text size (T1418 C)", () => {
  it("at the default size the bar is as before: no More row, the parts in the bar; no name, where line or exit row (T1483)", async () => {
    mount(1, await coqMouth());
    await ready();
    expect({
      more: screen.queryByTestId("water-map-more-toggle"),
      parts: !!screen.queryByTestId("water-map-parts-toggle"),
      gone: [screen.queryByTestId("water-map-name"), screen.queryByTestId("water-map-where"), screen.queryByTestId("water-map-exit")],
      pane: screen.queryByTestId("water-map-pane"),
    }).toEqual({ more: null, parts: true, gone: [null, null, null], pane: null });
  });

  // MUTATION: keep them side by side -> "Downstream" one letter under another in a window of 195 px
  it("(T2011) in a phone's browser at 200 % page zoom the steps stand one above the other, their words never cut", async () => {
    const wide = (w: number) => Object.defineProperty(document.documentElement, "clientWidth", { value: w, configurable: true });
    try {
      wide(195); window.dispatchEvent(new Event("resize"));
      mount(1, await coqMouth());
      await ready();
      expect([screen.getByTestId("water-map-steps").style.flexDirection, screen.getByTestId("water-map-step-up").style.webkitLineClamp]).toEqual(["column", ""]);
    } finally { cleanup(); wide(390); window.dispatchEvent(new Event("resize")); }
  });

  it("at 2x: the map keeps its share, the card holds the steps stacked whole, Show regulations, More (no name)", async () => {
    mount(2, await coqMouth());
    await ready();
    const steps = screen.getByTestId("water-map-steps");
    const order = [...screen.getByTestId("water-map-bar").querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid"))
      .filter((t) => ["water-map-steps", "water-map-regs", "water-map-more-toggle"].includes(t!));
    expect({
      pane: screen.getByTestId("water-map-pane").style.height,
      steps: steps.style.flexDirection,
      stepLines: [screen.getByTestId("water-map-step-down").style.webkitLineClamp, screen.getByTestId("water-map-step-up").style.webkitLineClamp],
      stepWords: [screen.getByTestId("water-map-step-down").textContent, screen.getByTestId("water-map-step-up").textContent],
      order,
      more: screen.getByTestId("water-map-more-toggle").getAttribute("aria-label"),
      expanded: screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded"),
      hidden: [screen.queryByTestId("water-map-parts-toggle"), screen.queryByTestId("water-map-name"), screen.queryByTestId("water-map-where"),
               screen.queryByTestId("water-map-exit")],
    }).toEqual({
      pane: "34%", steps: "column", stepLines: ["", ""],
      // the Coquitlam's mouth flows into tidal water: the lower step says so, and is off
      stepWords: ["Flows into the tidal Fraser River", WATER_MAP_WORDS.up],
      order: ["water-map-steps", "water-map-regs", "water-map-more-toggle"],
      more: "More about this water", expanded: "false", hidden: [null, null, null, null],
    });
  });

  it("More opens the parts row under the card (no where line, no exit row); pressed again it closes", async () => {
    mount(2, await coqMouth());
    await ready();
    fireEvent.click(screen.getByTestId("water-map-more-toggle"));
    const more = screen.getByTestId("water-map-more");
    expect([screen.getByTestId("water-map-more-toggle").getAttribute("aria-expanded"),
            more.contains(screen.getByTestId("water-map-parts-toggle")), screen.queryByTestId("water-map-where"),
            screen.queryByTestId("water-map-exit")]).toEqual(["true", true, null, null]);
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
