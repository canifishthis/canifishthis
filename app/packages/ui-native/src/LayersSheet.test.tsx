/**
 * THE LAYERS SHEET, direction B (owner 2026-10-21 late) — checked two ways.
 *
 * 1. THE REGISTRY AGAINST THE STYLE. A menu is a list of promises about what the map can do (a choice that named a
 *    colour mode the style lacked once threw from a render effect and blanked the app). Every group an entry sets is a
 *    toggleable style group, every toggleable group has a switch (private land had none), every always-shown entry
 *    names real, NON-toggleable layers — Indigenous land among them — and each water colouring exists as a lake mode.
 * 2. THE SHEET, MOUNTED: it draws the registry's VM whole — three sections, greyed tiles with their tags, the legend
 *    under the chosen colouring, the switches, the always-shown line — and nothing it used to carry (sources, live
 *    data, credits, the palette).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { STYLE_META } from "@app/map";
import { LAYER_DEFAULTS, LAYERS, STOCK_RECENCY, chooseLayer, layersVM, type LayerChoice, type LayerFacts }
  from "@app/core";
import { LayersSheet } from "./LayersSheet";
import { LIGHT } from "./theme";

const groups = new Map(STYLE_META.groups.map((g) => [g.id, g]));
const layerGroup = (STYLE_META as unknown as { layerGroup: Record<string, string> }).layerGroup;

describe("the layer registry against the style", () => {
  it("every group an entry sets is a TOGGLEABLE style group — never protected, access or admin", () => {
    const set = LAYERS.flatMap((e) => (e.sets?.groups ?? []).map((g) => `${e.id}:${g}:${groups.get(g)?.toggleable}`));
    expect(set).toEqual(["water.depth:depth:true", "overlay.contours:depth:true", "overlay.private:ownership:true",
                        "overlay.obstacles:obstacles:true"]);
  });

  it("every toggleable style group has a switch (a group with no switch can never be seen)", () => {
    const toggleable = STYLE_META.groups.filter((g) => g.toggleable).map((g) => g.id).sort();
    const switched = [...new Set(LAYERS.filter((e) => e.kind === "overlay").flatMap((e) => e.sets?.groups ?? []))].sort();
    expect(switched).toEqual(toggleable);
  });

  it("ALWAYS SHOWN names real layers in their own, non-toggleable groups — Indigenous land (reserves) included", () => {
    const always = LAYERS.filter((e) => e.kind === "always").map((e) =>
      `${e.label}: ${(e.draws?.layers ?? []).map((l) => `${l}/${layerGroup[l]}`).join(" ")}`
      + ` [${(e.draws?.groups ?? []).map((g) => `${g}:${groups.get(g)?.toggleable}`).join(" ")}]`);
    expect(always).toEqual([
      "parks and ecological reserves: park/protected park_closed/protected eco_reserve/protected [protected:false]",
      "Indigenous land (reserves): indigenous_land/access [access:false]",
      "no-access and permit-only land: no_access/access no_access_permit/access [access:false]",
      "region and management-unit lines: region/admin mu/admin [admin:false]",
    ]);
  });

  it("every layer an entry sets is one the Conditions view alone draws, or a runtime layer (the gauge dots)", () => {
    const viewShow = (id: string) => STYLE_META.views.filter((v) => (v.show ?? []).includes(id)).map((v) => v.id);
    const set = LAYERS.flatMap((e) => (e.sets?.layers ?? []).map((l) =>
      `${e.id}:${l}:${viewShow(l).join("+") || "-"}:${STYLE_META.runtimeLayers.includes(l)}`));
    expect(set).toEqual(["overlay.gauges:gauges:-:true", "overlay.arrows:stream__arrows:conditions:false"]);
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

const NONE: LayerFacts = { carries: { stocked: false, surveyed: false }, sheets: 0, online: true };
const FED: LayerFacts = { carries: { stocked: true, surveyed: true }, sheets: 1, online: true };

/** The Shell's wiring of the sheet, and nothing else: the choice, the VM over the facts, a press through chooseLayer. */
function Wired({ facts, start = LAYER_DEFAULTS, out, view = "map" }: {
  facts: LayerFacts; start?: LayerChoice; out: { c?: LayerChoice }; view?: "map" | "conditions";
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

  it("draws B: Map, Colour the water by, On the map, then the always-shown line — whole", () => {
    render(<Wired facts={NONE} out={{}} />);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(
      ["Layers", "MAP", "COLOUR THE WATER BY", "ON THE MAP"]);
    expect(radios()).toEqual(["Map *", "Satellite", "Corridors (off)", "Regulations *", "Stocked (off)", "Depth (off)"]);
    expect(switches()).toEqual(["Spots on", "Depth contours", "Private land", "Fish obstacles", "Pools and runs (off)", "Relief (off)"]);
    expect(text("layers-always")).toBe("Always shown: parks and ecological reserves, Indigenous land (reserves), "
      + "no-access and permit-only land, and region and management-unit lines. They are never switched off.");
  });

  it("(T173) the Fish obstacles row carries its key: an icon and a word per type, the dot last", () => {
    render(<Wired facts={NONE} out={{}} />);
    expect(text("obstacle-key")).toBe("FallsCascadeCanyonVelocity barrierCulvertDamOther");
    expect(screen.getAllByTestId(/^obstacle-icon-/).length).toBe(7);
  });

  it("each greyed tile and switch says why in its own tag", () => {
    render(<Wired facts={NONE} out={{}} />);
    const tile = (name: string) => screen.getByRole("radio", { name }).textContent;
    const row = (name: string) => screen.getByRole("switch", { name }).textContent;
    expect([tile("Corridors"), tile("Stocked"), tile("Depth"), row("Pools and runs"), row("Relief")]).toEqual([
      "CorridorsClose-up photos along rivers, download for offlineCOMING SOON",
      "StockedWhen a lake was last stockedCOMING SOON",
      "DepthWhich lakes have depth linesCOMING SOON",
      "Pools and runsSlow and fast water, read from lidarCOMING SOON",
      "ReliefLidar hillshadeCOMING SOON",
    ]);
    expect(text("lake-modes-note")).toBe(
      "Stocked and Depth have no data yet. They turn on by themselves when a release carries their values.");
  });

  it("the legend sits under the chosen colouring: the day's three statuses and (T54) no public access", () => {
    render(<Wired facts={NONE} out={{}} />);
    expect(text("water-legend")).toBe("ClosedIts own rulesRegion rules onlyNo public access");
  });

  it("no lake values: pressing a greyed tile or a coming-soon switch changes nothing", () => {
    const out: { c?: LayerChoice } = {};
    render(<Wired facts={NONE} out={out} />);
    fireEvent.click(screen.getByRole("radio", { name: "Stocked" }));
    fireEvent.click(screen.getByRole("radio", { name: "Corridors" }));
    fireEvent.click(screen.getByRole("switch", { name: "Pools and runs" }));
    expect(out.c).toEqual(LAYER_DEFAULTS);
  });

  it("a release carrying values: Stocked chooses, and its key says streams and wetlands draw plain", () => {
    const out: { c?: LayerChoice } = {};
    render(<Wired facts={FED} out={out} />);
    fireEvent.click(screen.getByRole("radio", { name: "Stocked" }));
    expect([out.c!.water, radios().slice(3), text("lake-modes-note")]).toEqual(
      ["water.stocked", ["Regulations", "Stocked *", "Depth"], null]);
    expect(text("water-legend")).toBe("Stocked this seasonStocked this yearStocked 1–3 years agoStocked 3–10 years ago"
      + "Stocked over 10 years agoNot stocked, or no record. Streams and wetlands draw plain: stocking is recorded for "
      + "lakes only.");
  });

  it("the switches flip: private land on, then off", () => {
    const out: { c?: LayerChoice } = {};
    render(<Wired facts={NONE} out={out} />);
    fireEvent.click(screen.getByRole("switch", { name: "Private land" }));
    expect([switches()[2], out.c!.on["overlay.private"]]).toEqual(["Private land on", true]);
    fireEvent.click(screen.getByRole("switch", { name: "Private land" }));
    expect([switches()[2], out.c!.on["overlay.private"]]).toEqual(["Private land", false]);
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
      ["Map", "Satellite * (off)"], "MapWorks offlineSHOWING", "SatellitePhoto map · needs internetNEEDS A CONNECTION",
      "Satellite needs a connection. Showing the map until you are back online; satellite returns by itself."]);
  });

  it("ON CONDITIONS: Show (Flow · Level · Temperature) first, the ground, the gauges and arrows — nothing of the Map tab's", () => {
    const out: { c?: LayerChoice } = {};
    render(<Wired facts={NONE} out={out} view="conditions" />);
    const before = [screen.getAllByRole("heading").map((h) => h.textContent), radios(), switches(),
                    text("water-legend"), text("layers-always")];
    fireEvent.click(screen.getByRole("radio", { name: "Level" }));
    expect([before, radios().slice(0, 3), out.c!.show]).toEqual([
      [["Layers", "SHOW", "MAP", "ON THE MAP"],
       ["Flow *", "Level", "Temperature", "Map *", "Satellite"],
       ["Spots on", "Gauges on", "Flow arrows on"],
       null,
       "Always shown: parks and ecological reserves, Indigenous land (reserves), and no-access and permit-only land. "
       + "They are never switched off."],
      ["Flow", "Level *", "Temperature"], "show.level"]);
  });

  it("carries no data sources, live data, credits or palette any more (they moved to the menu and the map)", () => {
    render(<Wired facts={NONE} out={{}} />);
    const all = document.body.textContent ?? "";
    for (const gone of ["Live data", "Stream gauges", "Palette", "Colour-blind", "OpenStreetMap", "Esri, Vantor",
                        "Data sources", "REACHES"])
      expect([gone, all.includes(gone)]).toEqual([gone, false]);
  });
});
