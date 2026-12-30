/**
 * (T1332, owner's pick "B+A") THE ANSWER TILES as drawn, from core's `infoTiles` on literal facts: a lake with all its facts,
 * the ESTIMATE tag inside a modelled tile, the OpenStreetMap credit under the grid; and the TEXT-SIZE LAYOUT (owner: "good
 * for bad eyes too"): three a row at the default size, two at a larger text size, one at the largest, the words wrapping
 * inside the tile and never cut (no tile text is set to one line or clipped).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PixelRatio } from "react-native";
import { infoTiles, type InfoWater, type WaterFactsOf } from "@app/core";
import { LIGHT } from "../theme";
import { InfoTileGrid } from "./InfoTiles";
import { tileColumns } from "./layout";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf =>
  ({ species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
     access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over });
const LAKE: InfoWater = {
  kind: "lake", areaHa: 500,
  facts: facts({
    lake: { max_depth: 56.4, max_depth_source: "survey", max_depth_year: 1960, mean_depth: null, mean_depth_year: null, secchi: 9,
            secchi_year: 1978, shoal_pct: null, shoal_year: null, elevation: null, shoreline: null, survey_report: null },
    access: { launches: 3, launch_type: "gravel", road: "2wd", camp_sites: 40, park_camping: null, dock: null },
  }),
};
const RIVER: InfoWater = {
  kind: "stream", areaHa: null,
  facts: facts({
    stream: { size_word: "small river", order: null, length: 39.9, drainage: null, mouth_elev: null, source_rise: null, aug_temp_mouth: 16.8,
              aug_temp_warmest: 0 },
    reach: { salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6, steelhead_dam_below: false },
  }),
};
const draw = (w: InfoWater, scale = 1) => {
  vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(scale);
  const t = infoTiles(w)!;
  return render(<InfoTileGrid testID="tiles" tiles={t.tiles} caption={t.caption} palette={LIGHT} />);
};

describe("the answer tiles", () => {
  it("a lake with its facts: each tile reads question, answer and sub line, in the owner's order", () => {
    draw(LAKE);
    expect(["deep", "big", "clear", "launch", "road", "camping"].map((k) => screen.getByTestId(`info-tile-${k}`).textContent)).toEqual([
      "Deepest56 mmeasured 1960", "Size500 ha1,236 acres", "See down to9 m" + "clear · 1978",
      "Boat launch3 publicgravel", "Road2WDa normal car is fine", "Camping40 sitesrec site"]);
  });
  it("a modelled tile carries its ESTIMATE tag inside it, a measured one does not; the caption is under the grid", () => {
    draw(RIVER);
    expect([screen.getByTestId("info-tile-august").textContent, screen.getByTestId("info-tile-seaRun").textContent]).toEqual(["Water in August17 °Cat the mouthEstimate", "Steelhead go upUp to 33.6 kmsalmon up to 16.1 kmEstimate"]);
    expect(screen.queryByTestId("info-tile-big-modelled")).toBeNull();
    expect(screen.getByTestId("tiles-caption").textContent).toBe("The app's fish map comes from known barriers. The fish map is not a count of fish.");
  });
  it("(T2144) a tile with a link: the answer is read whole and the link is a button of its own after it", () => {
    // MUTATION: the whole tile left one accessible thing (the button inside it can then not be reached)
    const press = vi.fn(), t = infoTiles(LAKE)!;
    render(<InfoTileGrid testID="tiles" caption={null} palette={LIGHT} tiles={t.tiles.map((x) => (x.key === "deep" ? { ...x, link: { words: "Depth charts", testID: "go", onPress: press } } : x))} />);
    const tile = screen.getByTestId("info-tile-deep"), link = screen.getByTestId("go");
    expect([tile.getAttribute("aria-label"), tile.querySelector("[aria-label]")!.getAttribute("aria-label"), link.closest("[aria-label^=Deepest]"), link.getAttribute("role"), link.textContent])
      .toEqual([null, t.tiles.find((x) => x.key === "deep")!.label, null, "button", "Depth charts"]);
    fireEvent.click(link);
    expect(press).toHaveBeenCalledTimes(1);
  });
  it("each tile is read whole by a screen reader (core's line)", () => {
    draw(RIVER);
    expect(screen.getByTestId("info-tile-seaRun").getAttribute("aria-label")).toBe(infoTiles(RIVER)!.tiles.at(-1)!.label);
  });
});

describe("the text size", () => {
  it("columns by the phone's font scale: 2 up to 1.49x, 1 from 1.5x", () => {
    expect([1, 1.15, 1.3, 1.49, 1.5, 2].map(tileColumns)).toEqual([2, 2, 2, 2, 1, 1]);
  });
  it("the tiles' width follows it: a half of the row, then the whole row; a lone last tile keeps its half; no tile text is cut to a line", () => {
    const widths = [1, 1.3, 2].map((s) => { const r = draw(LAKE, s); const w = screen.getByTestId("info-tile-deep").style.width; r.unmount(); return w; });
    expect(widths).toEqual(["48%", "48%", "100%"]);
    draw(LAKE, 1.3);
    expect(["deep", "camping"].map((k) => screen.getByTestId(`info-tile-${k}`).style.width)).toEqual(["48%", "48%"]);
    expect(screen.getByTestId("tiles").firstElementChild!.getAttribute("style")).toContain("align-items: stretch");
    cleanup();
    draw(LAKE, 2);
    const tile = screen.getByTestId("info-tile-deep");
    expect(tile.querySelectorAll("[style*='-webkit-line-clamp'], [style*='text-overflow: ellipsis']").length).toBe(0);
    expect(tile.style.overflow).not.toBe("hidden");
  });
  it("nothing in a tile is under 12 px, at any text size", () => {
    draw(LAKE, 1.3);
    const sizes = [...screen.getByTestId("tiles").querySelectorAll<HTMLElement>("*")].map((e) => parseFloat(e.style.fontSize)).filter((n) => !Number.isNaN(n));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });
});
