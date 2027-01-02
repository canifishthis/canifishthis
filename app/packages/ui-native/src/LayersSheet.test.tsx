/**
 * THE LAYERS SHEET, direction B (owner 2026-10-21 late) — checked two ways.
 *
 * 1. THE REGISTRY AGAINST THE STYLE. A menu is a list of promises about what the map can do (a choice that named a
 *    colour mode the style lacked once threw from a render effect and blanked the app). Every group an entry sets is a
 *    toggleable style group, every toggleable group has a switch (private land had none), every always-shown entry
 *    names real, NON-toggleable layers — Indigenous land among them — and each water colouring exists as a lake mode.
 * 2. THE SHEET, MOUNTED (T1302): it draws the registry's VM whole: the ground with its greyed tags, the shared switches, and on
 *    Conditions "This tab"; no colour choice, no key row, and nothing it used to carry (sources, live data, credits, the palette).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { STYLE_META } from "@app/map";
import { LAYER_DEFAULTS, LAYERS, STOCK_RECENCY, chooseLayer, layersVM, type LayerChoice, type LayerFacts }
  from "@app/core";
// (T1501) the phone's half of the satellite row (the tests run as the web, whose half draws none)
vi.mock("./corridors/SatelliteLayersRow", async () => await import("./corridors/SatelliteLayersRow.native"));
import { LayersSheet } from "./LayersSheet";
import { SATELLITE_HOME } from "./corridors/satelliteHome";
import { LIGHT } from "./theme";

const groups = new Map(STYLE_META.groups.map((g) => [g.id, g]));
const layerGroup = (STYLE_META as unknown as { layerGroup: Record<string, string> }).layerGroup;

describe("the layer registry against the style", () => {
  it("every group an entry sets is a TOGGLEABLE style group — never protected, access or admin", () => {
    const set = LAYERS.flatMap((e) => (e.sets?.groups ?? []).map((g) => `${e.id}:${g}:${groups.get(g)?.toggleable}`));
    expect(set).toEqual(["overlay.private:ownership:true",
                        "overlay.obstacles:obstacles:true", "overlay.riverPlaces:river_places:true"]);
  });

  it("every toggleable style group has a switch (a group with no switch can never be seen)", () => {
    const toggleable = STYLE_META.groups.filter((g) => g.toggleable).map((g) => g.id).sort();
    const switched = [...new Set(LAYERS.filter((e) => e.kind === "overlay").flatMap((e) => e.sets?.groups ?? []))].sort();
    // (T1288) `depth` is the one group no sheet switches: lines on a lake are the Info map's Depth segment, never a Layers choice
    expect(switched).toEqual(toggleable.filter((g) => g !== "depth"));
  });

  it("ALWAYS SHOWN names real layers in their own, non-toggleable groups — Indigenous land (reserves) included", () => {
    const always = LAYERS.filter((e) => e.kind === "always").map((e) =>
      `${e.label}: ${(e.draws?.layers ?? []).map((l) => `${l}/${layerGroup[l]}`).join(" ")}`
      + ` [${(e.draws?.groups ?? []).map((g) => `${g}:${groups.get(g)?.toggleable}`).join(" ")}]`);
    expect(always).toEqual([
      "parks and ecological reserves: park/protected park_closed/protected eco_reserve/protected [protected:false]",
      "Indigenous land (reserves): indigenous_land/access [access:false]",
      "no-access and permit-only land: no_access/access no_access_permit/access [access:false]",
      "slide danger area: hazard_area/access [access:false]",
      "region and management-unit lines: region/admin mu/admin [admin:false]",
    ]);
  });

  it("every layer an entry sets is one the Conditions view alone draws, or a runtime layer (the gauge dots, the water temperatures)", () => {
    const viewShow = (id: string) => STYLE_META.views.filter((v) => (v.show ?? []).includes(id)).map((v) => v.id);
    const set = LAYERS.flatMap((e) => (e.sets?.layers ?? []).map((l) =>
      `${e.id}:${l}:${viewShow(l).join("+") || "-"}:${STYLE_META.runtimeLayers.includes(l)}`));
    expect(set).toEqual(["overlay.gauges:gauges:-:true", "overlay.temperature:temperature:-:true", "overlay.arrows:stream__arrows:conditions:false"]);
  });

  it("every layer the Conditions view alone draws has a switch there (a layer with no switch cannot be turned off)", () => {
    const shown = STYLE_META.views.find((v) => v.id === "conditions")!.show ?? [];
    const switched = LAYERS.filter((e) => e.kind === "overlay" && e.views.includes("conditions"))
      .flatMap((e) => e.sets?.layers ?? []);
    expect(shown.filter((l) => !switched.includes(l))).toEqual([]);
  });

  it("each water colouring is a lake mode the style has (Regulations = the day's status)", () => {
    const lake = Object.keys(STYLE_META.colorModes.lake ?? {});
    expect(["profile", "stocked", "surveyed"].filter((m) => lake.includes(m)))
      .toEqual(["profile", "stocked", "surveyed"]);
  });

  it("the Stocked key's bands are the style's (`stock_recency`), in order", () => {
    expect(STOCK_RECENCY.map((b) => b.band)).toEqual(
      (STYLE_META as unknown as { enums: Record<string, string[]> }).enums.stock_recency!.filter((x) => x !== "never"));
  });
});

const NONE: LayerFacts = { carries: { stocked: false }, online: true };

/** The Shell's wiring of the sheet, and nothing else: the choice, the VM over the facts, a press through chooseLayer. */
function Wired({ facts, start = LAYER_DEFAULTS, out, view = "map" }: {
  facts: LayerFacts; start?: LayerChoice; out: { c?: LayerChoice }; view?: "map" | "conditions" | "info" | "water";
}) {
  const [c, setC] = useState(start);
  out.c = c;
  return <LayersSheet open onClose={() => {}} palette={LIGHT} vm={layersVM(view, c, facts)}
                      onChoose={(id) => setC((x) => chooseLayer(x, id, facts))} />;
}

const radios = () => screen.getAllByRole("radio").map((r) =>
  `${r.getAttribute("aria-label")}${r.getAttribute("aria-checked") === "true" ? " *" : ""}`
  + `${r.getAttribute("aria-disabled") === "true" ? " (off)" : ""}`);
const switches = () => screen.getAllByRole("switch").map((r) =>
  `${r.getAttribute("aria-label")}${r.getAttribute("aria-checked") === "true" ? " on" : ""}`
  + `${r.getAttribute("aria-disabled") === "true" ? " (off)" : ""}`);
const text = (id: string) => screen.queryByTestId(id)?.textContent ?? null;

describe("the Layers sheet, mounted", () => {
  afterEach(cleanup);

  it("draws the shared sheet (T1302): Map, then On the map; no colour choice, no key rows — whole", () => {
    render(<Wired facts={NONE} out={{}} />);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Layers", "Map", "On the map"]);
    expect(radios()).toEqual(["Map *", "Satellite", "Corridors"]);
    expect(screen.getByRole("radio", { name: "Corridors" }).textContent)
      .toBe("CorridorsClose-up photos of rivers. Download them to use offline.None saved");
    expect(switches()).toEqual(["Spots on", "Private land", "Fish obstacles", "River place names on"]);
    expect([text("layers-always"), text("water-legend"), text("obstacle-key"), text("lake-modes-note")]).toEqual([null, null, null, null]);
  });

  // (T1501, owner 2026-12-11: "they still go to the offline maps area for corridors instead of having it show the right layer
  // then having a button below like we discussed in proposals to also go to download satellite")
  it("(T1501) Corridors is chosen like Map and Satellite, its tag the count kept; it never opens a page", () => {
    const out: { c?: LayerChoice } = {};
    render(<Wired facts={{ ...NONE, corridors: 2 }} out={out} />);
    const r = screen.getByRole("radio", { name: "Corridors" });
    expect(r.textContent).toBe("CorridorsClose-up photos of rivers. Download them to use offline.2 saved");
    fireEvent.click(r);
    expect([radios(), out.c!.ground]).toEqual([["Map", "Satellite", "Corridors *"], "ground.corridors"]);
  });

  it("(T1501) the button below the choices opens the open water's satellite place, and closes the sheet", () => {
    const went: string[] = [];
    SATELLITE_HOME.set({ name: "Chehalis River", item: "gnis:1", open: () => went.push("home"), window: () => went.push("window") });
    try {
      render(<LayersSheet open onClose={() => went.push("closed")} palette={LIGHT}
                          vm={layersVM("water", { ...LAYER_DEFAULTS, ground: "ground.corridors" }, { ...NONE, corridors: 1 })} onChoose={() => {}} />);
      const b = screen.getByTestId("satellite-home-layers");
      fireEvent.click(b);
      expect([radios(), went]).toEqual([["Map", "Satellite", "Corridors *"], ["closed", "home"]]);
    } finally { act(() => SATELLITE_HOME.set(null)); }
  });

  it("THE SAME ROWS ON EVERY TAB (T1302): Map, Facts (Info) and a water's own map list the same ground and switches", () => {
    const rows = (view: "map" | "info" | "water") => {
      render(<Wired facts={NONE} out={{}} view={view} />);
      const r = [screen.getAllByRole("heading").map((h) => h.textContent), radios(), switches()];
      cleanup();
      return r;
    };
    const one = [["Layers", "Map", "On the map"], ["Map *", "Satellite", "Corridors"], ["Spots on", "Private land", "Fish obstacles", "River place names on"]];
    expect([rows("map"), rows("info"), rows("water")]).toEqual([one, one, one]);
  });

  it("the switches flip: private land on, then off", () => {
    const out: { c?: LayerChoice } = {};
    render(<Wired facts={NONE} out={out} />);
    fireEvent.click(screen.getByRole("switch", { name: "Private land" }));
    expect([switches()[1], out.c!.on["overlay.private"]]).toEqual(["Private land on", true]);
    fireEvent.click(screen.getByRole("switch", { name: "Private land" }));
    expect([switches()[1], out.c!.on["overlay.private"]]).toEqual(["Private land", false]);
  });

  it("SPOTS (owner 2026-10-22): its row wears the Spots tab's icon, is on by default, and flips off and on", () => {
    const out: { c?: LayerChoice } = {};
    render(<Wired facts={NONE} out={out} />);
    const row = screen.getByRole("switch", { name: "Spots" });
    const icons = () => [...row.querySelectorAll("[data-testid^='icon-']")].map((e) => e.getAttribute("data-testid"));
    const before = [switches()[0], row.textContent, icons()];
    fireEvent.click(row);
    const off = [switches()[0], out.c!.on["overlay.spots"]];
    fireEvent.click(screen.getByRole("switch", { name: "Spots" }));
    expect([before, off, [switches()[0], out.c!.on["overlay.spots"]]]).toEqual([
      ["Spots on", "SpotsYour saved spots", ["icon-spots"]], ["Spots", false], ["Spots on", true]]);
  });

  it("satellite offline: Map SHOWING, Satellite kept chosen but greyed, and the reason line", () => {
    render(<Wired facts={{ ...NONE, online: false }} start={{ ...LAYER_DEFAULTS, ground: "ground.satellite" }} out={{}} />);
    expect([radios().slice(0, 2), screen.getByRole("radio", { name: "Map" }).textContent,
            screen.getByRole("radio", { name: "Satellite" }).textContent, text("basemap-note")]).toEqual([
      ["Map", "Satellite * (off)"], "MapWorks offlineShowing", "SatellitePhoto map · needs internetNeeds a connection",
      "Satellite needs a connection. Showing the map until you are back online; satellite returns by itself."]);
  });

  it("ON CONDITIONS (T1302): the same rows, then \"This tab\": Gauges, Water temperature (T2198, off) and Flow arrows; no Show choice on the sheet", () => {
    render(<Wired facts={NONE} out={{}} view="conditions" />);
    expect([screen.getAllByRole("heading").map((h) => h.textContent), radios(), switches()]).toEqual([
      ["Layers", "Map", "On the map", "This tab"],
      ["Map *", "Satellite", "Corridors"],
      ["Spots on", "Private land", "Fish obstacles", "River place names on", "Gauges on", "Water temperature", "Flow arrows on"]]);
  });

  it("carries no data sources, live data, credits or palette any more (they moved to the menu and the map)", () => {
    render(<Wired facts={NONE} out={{}} />);
    const all = document.body.textContent ?? "";
    for (const gone of ["Live data", "Stream gauges", "Palette", "Colour-blind", "OpenStreetMap", "Esri, Vantor",
                        "Data sources", "Reaches"])
      expect([gone, all.includes(gone)]).toEqual([gone, false]);
  });
});
