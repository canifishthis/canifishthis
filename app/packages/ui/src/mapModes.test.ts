/** P12 (c): which layer is coloured by what, decided once here and drawn by the Shell. */
import { LAYER_DEFAULTS, layersVM } from "@app/core";
import { describe, expect, it } from "vitest";
import { mapModes, statusFeed, tapOpensWater, type MapModeInput } from "./mapModes";

const base: MapModeInput = {
  tab: "map", flowParam: "discharge", horizon: 3, zoomedOut: false, paired: true, statusOk: true,
  water: "regulations", groups: { depth: false, admin: true }, basemap: "map", imageryUp: true,
};
const at = (over: Partial<MapModeInput>) => mapModes({ ...base, ...over });

/** the Game fish colours: what a water's own map is drawn in, on every tab (T1745) */
const GAME_FISH = { stream: "profile", lake: "profile", under_lake: "plain", lake_flowing: "profile", wetland_flowing: "profile", gauges: "standing", basin: "plain" };

describe("mapModes (P12): the Shell's colouring decision, pure", () => {
  it("the Map tab with the day's status in: every water wears it, through the profile mode (colour-latency AP)", () => {
    expect(at({})).toEqual({
      onConditions: false, quantity: "flow", standingParam: "discharge", standingHorizon: 3, fieldOn: false,
      horizonsShown: false, asksVisible: false,
      modes: { stream: "profile", lake: "profile", under_lake: "plain", lake_flowing: "profile", wetland_flowing: "profile",
               gauges: "standing", basin: "plain" },
      waterModes: GAME_FISH,
      activeGroups: { depth: false, admin: true },
      basemap: "map", waterOnImagery: false, basemapNote: null,
    });
  });

  it("(T1548) the water is painted for imagery on the Satellite layer and on the Corridors layer; the map's ground stays the map's on Corridors", () => {
    expect(at({}).waterOnImagery).toBe(false);
    expect(at({ basemap: "satellite" }).waterOnImagery).toBe(true);
    expect(at({ corridorsDrawn: true }).waterOnImagery).toBe(true);
    expect(at({ corridorsDrawn: true }).basemap).toBe("map");
  });

  it("(T213) bait ban / fly only are no mode of their own: the Map tab stays on the status mode (the marks ride on it)", () => {
    expect(Object.values(at({}).modes)).not.toContain("method");
    expect(at({ salmon: true }).modes.stream).toBe("salmon");
  });

  it("(T1745) a water's own map is in the Game fish colours whatever the browse map shows: Salmon and the other tabs are the browse map's", () => {
    expect(at({ salmon: true }).modes).toEqual({ ...GAME_FISH, stream: "salmon", lake: "salmon", under_lake: "plain", lake_flowing: "salmon", wetland_flowing: "salmon" });
    expect(at({ salmon: true }).waterModes).toEqual(GAME_FISH);
    expect(at({ tab: "conditions" }).waterModes).toEqual(GAME_FISH);
    expect(at({ tab: "runs", runs: true, infoDepth: true }).waterModes).toEqual(GAME_FISH);
    // no index of the day's rules, or no proven pair: no rule colours at all, never the salmon ones
    expect(at({ salmon: true, statusOk: false }).waterModes.lake).toBe("plain");
    expect(at({ salmon: true, paired: false }).waterModes.lake).toBe("plain");
  });

  it("the ground drawn (owner 2026-10-21, satellite online-only): the choice while imagery is up; the drawn map and the reason while it is not", () => {
    const ground = (basemap: "map" | "satellite", imageryUp: boolean) => {
      const m = at({ basemap, imageryUp });
      return { basemap: m.basemap, basemapNote: m.basemapNote };
    };
    expect([ground("satellite", true), ground("satellite", false), ground("map", true), ground("map", false)])
      .toEqual([
        { basemap: "satellite", basemapNote: null },
        { basemap: "map", basemapNote:
            "Satellite needs a connection. Showing the map until you are back online; satellite returns by itself." },
        { basemap: "map", basemapNote: null },
        { basemap: "map", basemapNote: null },
      ]);
  });

  it("the ground changes no colouring: the same modes and groups on satellite, offline or not (one colouring pathway)", () => {
    const look = (m: ReturnType<typeof at>) => ({ modes: m.modes, activeGroups: m.activeGroups });
    expect([look(at({ basemap: "satellite" })), look(at({ basemap: "satellite", imageryUp: false }))])
      .toEqual([look(at({})), look(at({}))]);
  });

  it("the map is asked what is on screen only where something reads it (the one-pathway audit, 2026-10-21)", () => {
    // Map tab: the engine colours each tile, nothing reads the visible list — no `idle` -> React round trip per pan;
    // Conditions: the legend's marks
    expect([at({}), at({ tab: "conditions" })].map((m) => m.asksVisible)).toEqual([false, true]);
  });

  it("the Map tab before the index is in: plain, never 'base'", () => {
    expect(at({ statusOk: false }).modes).toEqual({
      stream: "plain", lake: "plain", under_lake: "plain", lake_flowing: "plain", wetland_flowing: "plain", gauges: "standing",
      basin: "plain" });
  });

  it("(T1688) while the colours are on their way the water is grey (waiting), never the blue of a rule class; a failed read is plain", () => {
    const look = (over: Partial<MapModeInput>) => { const m = at(over).modes; return `${m.stream} ${m.lake} ${m.lake_flowing} ${m.wetland_flowing}`; };
    expect(look({ statusOk: false, waiting: true })).toBe("waiting waiting waiting waiting");
    expect(look({ paired: false, waiting: true, tab: "conditions" })).toBe("waiting waiting waiting waiting");
    expect(look({ waiting: true })).toBe("profile profile profile profile");
    expect(look({ statusOk: false, waiting: false })).toBe("plain plain plain plain");
  });

  it("ONE WATER COLOURING (owner 2026-10-21 late): a lake measure colours the lakes by it and EVERY other water neutral", () => {
    const look = (water: "regulations" | "stocked", over: Partial<MapModeInput> = {}) => {
      const m = at({ water, ...over }).modes;
      return `${m.stream} ${m.lake} ${m.lake_flowing} ${m.wetland_flowing}`;
    };
    expect([look("regulations"), look("stocked"), look("stocked", { statusOk: false }), look("stocked", { paired: false })]).toEqual([
      "profile profile profile profile",
      "quiet stocked quiet quiet",
      "quiet stocked quiet quiet",
      "plain plain plain plain",
    ]);
  });

  it("MUTATION PIN: no rule lets a stream keep the day's status while the lakes show a measure", () => {
    const m = at({ water: "stocked" }).modes;
    expect([m.stream, m.lake_flowing, m.wetland_flowing]).toEqual(["quiet", "quiet", "quiet"]);
  });

  it("the water colouring is the Map tab's: Conditions answers its own question for every water", () => {
    expect(at({ tab: "conditions", water: "stocked" }).modes).toEqual(at({ tab: "conditions" }).modes);
  });

  it("the groups are the registry's, passed through untouched (on every tab but the Info map's Depth)", () => {
    expect(at({ groups: { depth: false, ownership: true } }).activeGroups).toEqual({ depth: false, ownership: true });
  });

  it("Conditions, flow, zoomed out: standings everywhere, the field on, the map's horizons offered", () => {
    expect(at({ tab: "conditions", zoomedOut: true })).toEqual({
      onConditions: true, quantity: "flow", standingParam: "discharge", standingHorizon: 3, fieldOn: true,
      horizonsShown: true, asksVisible: true,
      modes: { stream: "standing", lake: "standing", under_lake: "plain", lake_flowing: "standing", wetland_flowing: "standing",
               gauges: "standing", basin: "standing" },
      waterModes: GAME_FISH,
      activeGroups: { depth: false, admin: true },
      basemap: "map", waterOnImagery: false, basemapNote: null,
    });
  });

  it("(T1189 lane ii, T1288) Info with the Depth segment: lakes wear the survey tint, every other water grey (T2144), no runs, no field, depth lines on; Stocked is no Info segment", () => {
    const m = (over: Partial<MapModeInput>) => at({ tab: "runs", runs: true, runsField: true, zoomedOut: true, ...over });
    const depth = m({ infoDepth: true });
    expect([depth.modes, depth.fieldOn, depth.activeGroups]).toEqual([
      { stream: "quiet", under_lake: "quiet", lake: "surveyed", lake_flowing: "quiet", wetland_flowing: "quiet", gauges: "standing", basin: "plain" }, false,
      { depth: true, admin: true }]);
    // Runs and a kept Stocked stay on the runs; off a proven pair nothing is tinted
    expect([m({}).modes.stream, m({ water: "stocked" }).modes.lake, m({ infoDepth: true, paired: false }).modes.lake])
      .toEqual(["runs", "runs", "plain"]);
    // the field of watershed groups is the runs'; with Depth chosen it is not drawn, so a tap opens a water at any zoom (`tapOpensWater` infoDepth), the Runs tap rule unchanged
    const tap = (zoom: number, infoDepth?: boolean) => tapOpensWater({ tab: "runs", flowParam: "discharge", zoom, handover: 10, infoDepth });
    expect([tap(6), tap(10), tap(6, true), tap(6, false)]).toEqual([false, true, true, false]);
    expect(tapOpensWater({ tab: "map", flowParam: "discharge", zoom: 6, handover: 10, infoDepth: true })).toBe(true);
    expect([m({}).fieldOn, m({}).modes.basin]).toEqual([true, "runs"]);
  });

  it("(T200) Info with the Stocked segment: lakes wear how long ago they were stocked, the rest grey (T2144), no runs and no depth lines; no other tab carries it", () => {
    const m = (over: Partial<MapModeInput>) => at({ tab: "runs", runs: true, runsField: true, zoomedOut: true, infoStocked: true, ...over });
    expect([m({}).modes, m({}).fieldOn, m({}).activeGroups.depth]).toEqual([
      { stream: "quiet", under_lake: "quiet", lake: "stocked", lake_flowing: "quiet", wetland_flowing: "quiet", gauges: "standing", basin: "plain" }, false, false]);
    expect([m({ paired: false }).modes.lake, m({ tab: "map" }).modes.lake, m({ tab: "conditions" }).modes.lake, m({ infoStocked: false }).modes.lake])
      .toEqual(["plain", at({ tab: "map" }).modes.lake, at({ tab: "conditions" }).modes.lake, "runs"]);
    // far out the map draws numbers and its key has no colours: no lake wears one, and the runs keep theirs
    expect([m({ stockedFar: true }).modes.lake, m({ stockedFar: true }).modes.stream, m({ stockedFar: true, infoStocked: false }).modes.lake]).toEqual(["quiet", "quiet", "runs"]);
  });

  it("(T1288, owner: \"Depth will only be on the info map\") the Info Depth pick tints NOTHING on the Rules or Conditions map, and its lines do not draw there", () => {
    const rules = at({ tab: "map", infoDepth: true }), plain = at({ tab: "map" });
    const cond = at({ tab: "conditions", infoDepth: true }), condPlain = at({ tab: "conditions" });
    expect([rules.modes, rules.activeGroups, cond.modes, cond.activeGroups])
      .toEqual([plain.modes, plain.activeGroups, condPlain.modes, condPlain.activeGroups]);
    expect([Object.values(rules.modes).includes("surveyed"), rules.activeGroups.depth, cond.activeGroups.depth]).toEqual([false, false, false]);
  });

  it("(T1743) leaving Depth takes its lines off again: the map changes only the groups it is handed, so every tab names the depth group", () => {
    // the groups the app really hands over, which name no depth group: the switch for it was retired (T1288)
    const { groups } = layersVM("map", LAYER_DEFAULTS, { carries: { stocked: false }, online: true }).effective;
    expect(groups).toEqual({ ownership: false, obstacles: false, river_places: true });
    const depth = (over: Partial<MapModeInput>) => at({ groups, runs: true, infoDepth: true, ...over }).activeGroups;
    expect(depth({ tab: "runs" })).toEqual({ ownership: false, obstacles: false, river_places: true, depth: true });
    const off = { ownership: false, obstacles: false, river_places: true, depth: false };
    expect([depth({ tab: "map" }), depth({ tab: "conditions" }), depth({ tab: "runs", infoDepth: false }), depth({ tab: "runs", infoDepth: undefined })])
      .toEqual([off, off, off, off]);
  });

  it("(T2125) Runs still on their way: the waters wait in grey; on Depth in the grey that stays (T2144), and once they are read or lost, plain as before", () => {
    const m = (over: Partial<MapModeInput>) => at({ tab: "runs", runs: false, runsWaiting: true, ...over }).modes;
    expect([m({}).stream, m({}).lake, m({ infoDepth: true }).stream, m({ runsWaiting: false }).stream, m({ runs: true }).stream, at({ tab: "map", runsWaiting: true }).modes.stream])
      .toEqual(["waiting", "waiting", "quiet", "plain", "runs", at({ tab: "map" }).modes.stream]);
  });
  it("(T261) Runs: every water by the runs, whatever the Map tab's colouring; the watershed groups zoomed out", () => {
    const out = at({ tab: "runs", runs: true, runsField: true, zoomedOut: true, water: "stocked" });
    expect([out.modes, out.fieldOn, out.horizonsShown, out.asksVisible]).toEqual([
      { stream: "runs", lake: "runs", under_lake: "plain", lake_flowing: "runs", wetland_flowing: "runs", gauges: "standing", basin: "runs" },
      true, false, false]);
    expect(at({ tab: "runs", runs: true, runsField: true, zoomedOut: false }).fieldOn).toBe(false);
    // a feed without the field: the rivers at every zoom, no field drawn
    expect([at({ tab: "runs", runs: true, zoomedOut: true }).fieldOn, at({ tab: "runs", runs: true }).modes.basin])
      .toEqual([false, "plain"]);
    // before the feed is in, or on an unproven pair: plain, never the regulations
    expect(at({ tab: "runs" }).modes.stream).toBe("plain");
    expect(at({ tab: "runs", runs: true, paired: false }).modes).toEqual(at({ tab: "map", paired: false }).modes);
    // and the Map tab never paints runs
    expect(at({ tab: "map", runs: true }).modes.stream).toBe("profile");
  });

  it("Conditions, level, zoomed in: standings on the level question, no field", () => {
    const m = at({ tab: "conditions", flowParam: "level" });
    expect([m.quantity, m.standingParam, m.fieldOn, m.modes.stream, m.modes.basin])
      .toEqual(["level", "level", false, "standing", "standing"]);
  });

  it("Conditions under temperature: the water and the dots by step (T2151), today only, no field, no horizons", () => {
    expect(at({ tab: "conditions", flowParam: "temperature", zoomedOut: true })).toEqual({
      onConditions: true, quantity: "temperature", standingParam: "discharge", standingHorizon: 0, fieldOn: false,
      horizonsShown: false, asksVisible: true,
      modes: { stream: "temperature", lake: "temperature", under_lake: "quiet", lake_flowing: "temperature", wetland_flowing: "temperature",
               gauges: "temperature", basin: "plain" },
      waterModes: { ...GAME_FISH, gauges: "temperature" },
      activeGroups: { depth: false, admin: true },
      basemap: "map", waterOnImagery: false, basemapNote: null,
    });
  });

  it("paints the map at the chosen horizon, ten days included (owner 2026-10-20)", () => {
    expect(at({ tab: "conditions", horizon: 10 }).standingHorizon).toBe(10);
    expect(at({ tab: "conditions", horizon: 10, flowParam: "level" }).standingHorizon).toBe(10);
  });

  it("a pair not PROVEN colours nothing, on either tab — a mixed pair, and one not yet established (P11)", () => {
    // `ok === null` used to colour: the window between the map appearing and the pair being checked is exactly when
    // a mixed pair paints real readings onto the wrong rivers
    for (const tab of ["map", "conditions"] as const)
      expect(at({ tab, paired: false, zoomedOut: true }).modes).toEqual({
        stream: "plain", lake: "plain", under_lake: "plain", lake_flowing: "plain", wetland_flowing: "plain", gauges: "standing",
        basin: "plain" });
  });
});

describe("statusFeed: how the day's status reaches the map (colour-ap review)", () => {
  const index = {} as never;
  const day = new Date(2026, 9, 21);
  it("the index and the day as MapProps.status", () => {
    expect(statusFeed({ statusOk: true, index, day })).toEqual({ index, day });
  });
  it("not a proven pair, or no index: nothing", () => {
    expect(statusFeed({ statusOk: false, index, day })).toBeNull();
    expect(statusFeed({ statusOk: true, index: null, day })).toBeNull();
  });
});

describe("(T1386) the owner's Mapbox switch holds the satellite off", () => {
  it("the map is drawn and the sheet says why, not 'no connection'", () => {
    const m = at({ basemap: "satellite", imageryUp: false, satelliteOff: true });
    expect(m.basemap).toBe("map");
    expect(m.basemapNote).toBe("Satellite is off for now.");
    expect(at({ basemap: "satellite", imageryUp: false }).basemapNote).not.toBe("Satellite is off for now.");
  });
});
