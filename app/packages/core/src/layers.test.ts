/**
 * THE LAYER REGISTRY (owner 2026-10-21 late, layers menu direction B; T1302 / T1401, owner 2026-12-04 "A: only what every tab
 * shares"): availability is derived, the sheet lists the SAME rows on every map tab (the ground, Spots, Private land, Fish obstacles)
 * and Conditions adds "This tab" (Gauges, Water temperature, Flow arrows); no colour choice and no key row is on it; and what the map is handed falls back
 * while the choice is kept. Whole-object asserts; the derivation is mutation-pinned (a fact that is
 * ignored makes a case here fail — memory "checks seeded from input launder").
 */
import { describe, expect, it } from "vitest";
import { LAYER_DEFAULTS, LAYERS, RETIRED_LAYER_IDS, availability, chooseLayer, chooseShow, groundGroups, groundOnly, layersVM, restoreLayers, saveLayers, waterLegend, wantsLakeFacts, depthLegend,
         type LayerFacts } from "./layers";

const NONE: LayerFacts = { carries: { stocked: false }, online: true };
const FED: LayerFacts = { carries: { stocked: true }, online: true };
const OFFLINE: LayerFacts = { ...NONE, online: false };
const tiles = (ts: readonly { id: string; chosen: boolean; enabled: boolean; tag: string | null }[]) =>
  ts.map((t) => `${t.id}${t.chosen ? " *" : ""}${t.enabled ? "" : " (off)"}${t.tag ? ` [${t.tag}]` : ""}`);

describe("the registry", () => {
  it("lists every entry once, each set with exactly one default", () => {
    expect(LAYERS.map((e) => `${e.kind}:${e.id}`)).toEqual([
      "show:show.flow", "show:show.level", "show:show.temperature",
      "ground:ground.map", "ground:ground.satellite", "ground:ground.corridors",
      "water:water.regulations", "water:water.stocked",
      "overlay:overlay.spots", "overlay:overlay.private", "overlay:overlay.obstacles", "overlay:overlay.riverPlaces",
      "overlay:overlay.gauges", "overlay:overlay.temperature", "overlay:overlay.arrows",
      "always:always.protected", "always:always.indigenous", "always:always.noaccess", "always:always.hazard", "always:always.admin",
    ]);
    expect(LAYERS.filter((e) => e.kind === "ground" && e.default).map((e) => e.id)).toEqual(["ground.map"]);
    expect(LAYERS.filter((e) => e.kind === "water" && e.default).map((e) => e.id)).toEqual(["water.regulations"]);
    expect(LAYERS.filter((e) => e.kind === "show" && e.default).map((e) => e.id)).toEqual(["show.flow"]);
    expect(new Set(LAYERS.map((e) => e.id)).size).toBe(LAYERS.length);
  });

  it("an always-shown entry sets nothing (it is never a choice)", () => {
    expect(LAYERS.filter((e) => e.kind === "always" && e.sets)).toEqual([]);
  });

  it("the defaults: Flow, the drawn map, regulations, the Map tab's switches off, the Conditions map's gauges and arrows on", () => {
    expect(LAYER_DEFAULTS).toEqual({ show: "show.flow", ground: "ground.map", water: "water.regulations",
      on: { "overlay.spots": true, "overlay.private": false, "overlay.obstacles": false, "overlay.riverPlaces": true,
            "overlay.gauges": true, "overlay.temperature": false, "overlay.arrows": true } });
  });

  it("which view each entry belongs to: the ground and Spots, Private land, Fish obstacles on EVERY tab (Facts too); the gauges and arrows "
     + "on Conditions only; Show and the water colourings on no sheet", () => {
    const of = (v: "map" | "conditions" | "info") => LAYERS.filter((e) => e.views.includes(v)).map((e) => e.id);
    const shared = ["ground.map", "ground.satellite", "ground.corridors", "overlay.spots", "overlay.private", "overlay.obstacles", "overlay.riverPlaces"];
    expect([of("conditions"), of("map"), of("info")]).toEqual([
      [...shared, "overlay.gauges", "overlay.temperature", "overlay.arrows", "always.protected", "always.indigenous", "always.noaccess", "always.hazard"],
      [...shared, "always.protected", "always.indigenous", "always.noaccess", "always.hazard", "always.admin"],
      shared,
    ]);
    expect(LAYERS.filter((e) => e.views.length === 0).map((e) => e.id))
      .toEqual(["show.flow", "show.level", "show.temperature", "water.regulations", "water.stocked"]);
  });
});

describe("availability: built -> release -> network", () => {
  const e = (id: string) => LAYERS.find((x) => x.id === id)!;
  it("each branch, with its reason", () => {
    expect([
      // no entry waits to be built today (T1411: Corridors was the last); the branch on an entry made for it
      availability({ ...e("ground.satellite"), needs: { built: false } }, FED),
      availability(e("water.stocked"), NONE),
      availability(e("water.stocked"), FED),
      availability(e("ground.satellite"), OFFLINE),
      availability(e("ground.satellite"), NONE),
      availability(e("ground.map"), OFFLINE),
    ]).toEqual([
      { state: "coming-soon", reason: "Coming soon." },
      { state: "no-data", reason: "No data yet. This layer turns on by itself when data arrives." },
      { state: "ok" },
      { state: "online-only", reason:
          "Satellite needs a connection. Showing the map until you are back online; satellite returns by itself." },
      { state: "ok" },
      { state: "ok" },
    ]);
  });

  it("(T1415) satellite refused by its provider while online says so, never 'needs a connection'; the tag and line whole", () => {
    const tile = (f: typeof OFFLINE) => layersVM("map", { ...LAYER_DEFAULTS, ground: "ground.satellite" }, f).ground.tiles.find((t) => t.id === "ground.satellite")!.tag;
    expect([availability(e("ground.satellite"), { ...OFFLINE, refused: true }),
            availability(e("ground.map"), { ...OFFLINE, refused: true }),
            tile({ ...OFFLINE, refused: true }), tile(OFFLINE)]).toEqual([
      { state: "refused", reason: "Satellite is not available right now. Showing the map." },
      { state: "ok" },
      "Not available", "Needs a connection",
    ]);
  });

  it("MUTATION PIN: Stocked is read from its OWN fact (stocked, not surveyed)", () => {
    const only = (k: "stocked" | "surveyed") => ({ ...NONE, carries: { stocked: k === "stocked", surveyed: k === "surveyed" } });
    expect([availability(e("water.stocked"), only("stocked")).state, availability(e("water.stocked"), only("surveyed")).state])
      .toEqual(["ok", "no-data"]);
  });
});

const SHARED_ROWS = ["overlay.spots *", "overlay.private", "overlay.obstacles", "overlay.riverPlaces *"];

describe("layersVM: the sheet, whole", () => {
  it("(T1707) where no map is kept on the device (the web) the Map tile does not say it works offline; the others are as they were", () => {
    const notes = (f: Parameters<typeof layersVM>[2]) => layersVM("map", LAYER_DEFAULTS, f).ground.tiles.map((t) => [t.label, t.note]);
    expect([notes({ ...NONE, corridors: false, offline: false }), notes({ ...NONE, corridors: false })]).toEqual([
      [["Map", null], ["Satellite", "Photo map · needs internet"]],
      [["Map", "Works offline"], ["Satellite", "Photo map · needs internet"]]]);
  });

  it("the default sheet on the Map tab: the ground, then the shared switches; no colouring tile, no tab group", () => {
    const vm = layersVM("map", LAYER_DEFAULTS, NONE);
    expect({ title: vm.title, ground: { ...vm.ground, tiles: tiles(vm.ground.tiles) },
             overlays: { ...vm.overlays, rows: tiles(vm.overlays.rows) }, tab: vm.tab, effective: vm.effective })
      .toEqual({
        title: "Layers",
        ground: { title: "Map", note: null,
                  tiles: ["ground.map *", "ground.satellite", "ground.corridors [None saved]"] },
        overlays: { title: "On the map", rows: SHARED_ROWS },
        tab: { title: "This tab", rows: [] },
        effective: { basemap: "map", corridors: false, water: "regulations", show: "discharge",
                     groups: { ownership: false, obstacles: false, river_places: true }, layers: { gauges: false, temperature: false, stream__arrows: false }, pins: { spots: true } },
      });
  });

  it("every row carries its words", () => {
    const vm = layersVM("conditions", LAYER_DEFAULTS, NONE);
    expect([...vm.ground.tiles, ...vm.overlays.rows, ...vm.tab.rows].map((t) => `${t.label} · ${t.note}`)).toEqual([
      "Map · Works offline", "Satellite · Photo map · needs internet", "Corridors · Close-up photos of rivers. Download them to use offline.",
      "Spots · Your saved spots",
      "Private land · Who owns the land, not who may enter. Off at first. Zoom in to see it.",
      "Fish obstacles · Waterfalls, cascades, culverts and dams. Zoom in to see them.",
      "River place names · Pools, bars and runs that anglers know by name. Zoom in to see them.",
      "Gauges · Gauges, coloured by their reading", "Water temperature · At gauges that measure it", "Flow arrows · Which way the water runs",
    ]);
  });

  it("THE SAME SHARED ROWS ON EVERY TAB (T1302): Map, Facts and Conditions list the same ground and the same switches, Facts too", () => {
    const shape = (v: "map" | "water" | "conditions" | "info") => {
      const vm = layersVM(v, LAYER_DEFAULTS, NONE);
      return [vm.ground.tiles.map((t) => t.id), vm.overlays.rows.map((r) => r.id), vm.tab.rows.map((r) => r.id)];
    };
    const shared = [["ground.map", "ground.satellite", "ground.corridors"], ["overlay.spots", "overlay.private", "overlay.obstacles", "overlay.riverPlaces"]];
    expect([shape("map"), shape("water"), shape("conditions"), shape("info")]).toEqual([
      [...shared, []], [...shared, []], [...shared, ["overlay.gauges", "overlay.temperature", "overlay.arrows"]], [...shared, []]]);
  });

  it("a Stocked choice no sheet lists draws nothing of its own: Regulations drawn, no colouring on any tab", () => {
    const vm = layersVM("map", { ...LAYER_DEFAULTS, water: "water.stocked" }, FED);
    expect([vm.water.drawn, vm.effective.water]).toEqual(["regulations", "regulations"]);
  });

  it("(T1288) Depth is not on the Layers sheet: no colouring tile, no contours switch, no depth group handed to any map", () => {
    const vm = layersVM("map", LAYER_DEFAULTS, FED);
    expect([vm.overlays.rows.map((r) => r.id), vm.effective.groups]).toEqual([
      ["overlay.spots", "overlay.private", "overlay.obstacles", "overlay.riverPlaces"], { ownership: false, obstacles: false, river_places: true }]);
  });

  it("satellite offline: Map tagged SHOWING, Satellite kept chosen but greyed and tagged, the reason said", () => {
    const vm = layersVM("map", { ...LAYER_DEFAULTS, ground: "ground.satellite" }, OFFLINE);
    expect([tiles(vm.ground.tiles), vm.ground.note, vm.effective.basemap]).toEqual([
      ["ground.map [Showing]", "ground.satellite * (off) [Needs a connection]", "ground.corridors [None saved]"],
      "Satellite needs a connection. Showing the map until you are back online; satellite returns by itself.",
      "satellite"]);
  });

  it("switches: private land sets its style group", () => {
    const vm = layersVM("map", { ...LAYER_DEFAULTS, on: { ...LAYER_DEFAULTS.on, "overlay.private": true } }, NONE);
    expect(vm.effective.groups).toEqual({ ownership: true, obstacles: false, river_places: true });
  });

  it("(T173, T1302) fish obstacles: off by default, on sets its style group on every tab", () => {
    const c = chooseLayer(LAYER_DEFAULTS, "overlay.obstacles", NONE);
    expect([c.on["overlay.obstacles"], layersVM("map", c, NONE).effective.groups,
            layersVM("conditions", c, NONE).effective.groups.obstacles, layersVM("info", c, NONE).effective.groups.obstacles])
      .toEqual([true, { ownership: false, obstacles: true, river_places: true }, true, true]);
  });

  it("(T1372 item 10, T1302) on the Info map the sheet holds the shared rows, whole: the ground and the switches, no tab group", () => {
    const vm = layersVM("info", LAYER_DEFAULTS, NONE);
    expect({ ground: vm.ground.tiles.map((t) => t.id + (t.chosen ? " *" : "")),
             overlays: vm.overlays.rows.map((r) => r.id + (r.chosen ? " *" : "")), tab: vm.tab.rows })
      .toEqual({ ground: ["ground.map *", "ground.satellite", "ground.corridors"],
                 overlays: ["overlay.spots *", "overlay.private", "overlay.obstacles", "overlay.riverPlaces *"], tab: [] });
  });

  it("on Conditions, whole: the shared rows, then \"This tab\" (Gauges, Water temperature, Flow arrows); no Show, no water colouring", () => {
    const vm = layersVM("conditions", LAYER_DEFAULTS, NONE);
    expect({ title: vm.title, ground: tiles(vm.ground.tiles), overlays: { ...vm.overlays, rows: tiles(vm.overlays.rows) },
             tab: { ...vm.tab, rows: tiles(vm.tab.rows) }, effective: vm.effective }).toEqual({
      title: "Layers",
      ground: ["ground.map *", "ground.satellite", "ground.corridors [None saved]"],
      overlays: { title: "On the map", rows: SHARED_ROWS },
      tab: { title: "This tab", rows: ["overlay.gauges *", "overlay.temperature", "overlay.arrows *"] },
      effective: { basemap: "map", corridors: false, water: "regulations", show: "discharge", groups: { ownership: false, obstacles: false, river_places: true },
                   layers: { gauges: true, temperature: false, stream__arrows: true }, pins: { spots: true } },
    });
  });

  it("Level: one quantity, chosen once (by the foot's picker, no sheet row) — the Conditions map is handed level", () => {
    const level = chooseShow(LAYER_DEFAULTS, "level");
    expect([level.show, layersVM("conditions", level, NONE).effective.show]).toEqual(["show.level", "level"]);
  });

  it("MUTATION PIN: a tab's own switch never reaches another tab (the arrows are Conditions', private land is every tab's)", () => {
    const c = { ...LAYER_DEFAULTS, on: { ...LAYER_DEFAULTS.on, "overlay.private": true, "overlay.arrows": false } };
    expect([layersVM("conditions", c, NONE).effective.groups, layersVM("conditions", c, NONE).effective.layers,
            layersVM("map", c, NONE).effective.groups, layersVM("map", c, NONE).effective.layers]).toEqual([
      { ownership: true, obstacles: false, river_places: true }, { gauges: true, temperature: false, stream__arrows: false },
      { ownership: true, obstacles: false, river_places: true }, { gauges: false, temperature: false, stream__arrows: false }]);
  });

  it("chooseShow: the panel's own chart quantity sets the same one choice", () => {
    expect([chooseShow(LAYER_DEFAULTS, "level").show, chooseShow(LAYER_DEFAULTS, "temperature").show,
            chooseShow(chooseShow(LAYER_DEFAULTS, "level"), "discharge").show])
      .toEqual(["show.level", "show.temperature", "show.flow"]);
  });
});

describe("chooseLayer", () => {
  it("a tile chooses; a switch flips; an unavailable entry is never chosen", () => {
    expect([
      chooseLayer(LAYER_DEFAULTS, "ground.satellite", NONE).ground,
      chooseLayer(LAYER_DEFAULTS, "water.stocked", FED).water,
      chooseLayer(LAYER_DEFAULTS, "overlay.private", NONE).on["overlay.private"],
      chooseLayer(chooseLayer(LAYER_DEFAULTS, "overlay.private", NONE), "overlay.private", NONE).on["overlay.private"],
      chooseLayer(LAYER_DEFAULTS, "always.indigenous", FED) === LAYER_DEFAULTS,
      chooseLayer(LAYER_DEFAULTS, "show.temperature", NONE).show,
      chooseLayer(LAYER_DEFAULTS, "overlay.gauges", NONE).on["overlay.gauges"],
      chooseLayer(LAYER_DEFAULTS, "overlay.spots", NONE).on["overlay.spots"],
    ]).toEqual(["ground.satellite", "water.regulations", true, false, true, "show.flow", false, false]);
    // (T1302) Stocked and Show are no sheet rows: a press cannot set them, even where the release carries the values
  });
});

describe("SPOTS (owner 2026-10-22: \"toggle our spots on and off in the layer menu\")", () => {
  it("one switch, listed on every map, on by default; off hands every map no spot pins", () => {
    const off = chooseLayer(LAYER_DEFAULTS, "overlay.spots", NONE);
    const row = (v: "map" | "conditions" | "water", c = LAYER_DEFAULTS) =>
      layersVM(v, c, NONE).overlays.rows.filter((r) => r.id === "overlay.spots").map((r) => `${r.label} · ${r.note}${r.chosen ? " *" : ""}`);
    expect([row("map"), row("conditions"), row("water"), row("map", off), row("conditions", off),
            layersVM("map", LAYER_DEFAULTS, NONE).effective.pins, layersVM("conditions", LAYER_DEFAULTS, NONE).effective.pins,
            layersVM("water", LAYER_DEFAULTS, NONE).effective.pins,
            layersVM("map", off, NONE).effective.pins, layersVM("conditions", off, NONE).effective.pins,
            layersVM("water", off, NONE).effective.pins]).toEqual([
      ["Spots · Your saved spots *"], ["Spots · Your saved spots *"], ["Spots · Your saved spots *"],
      ["Spots · Your saved spots"], ["Spots · Your saved spots"],
      { spots: true }, { spots: true }, { spots: true }, { spots: false }, { spots: false }, { spots: false }]);
  });
});

describe("the choice, kept (owner 2026-10-22: a switch stays as it was left)", () => {
  it("round-trips whole through its text", () => {
    const c = chooseShow(chooseLayer(chooseLayer(LAYER_DEFAULTS, "overlay.spots", NONE), "ground.satellite", NONE), "level");
    expect(restoreLayers(saveLayers(c))).toEqual({ show: "show.level", ground: "ground.satellite",
      water: "water.regulations", on: { ...LAYER_DEFAULTS.on, "overlay.spots": false } });
  });

  it("nothing saved, unreadable text, or ids the registry no longer has: the defaults, kept where they still mean "
     + "something", () => {
    expect([
      restoreLayers(null),
      restoreLayers("{not json"),
      restoreLayers("[1,2]"),
      restoreLayers(JSON.stringify({ show: "show.gone", ground: "always.admin", water: 7,
                                     on: { "overlay.spots": false, "overlay.gone": true, "ground.map": false,
                                           "overlay.private": "yes" } })),
    ]).toEqual([LAYER_DEFAULTS, LAYER_DEFAULTS, LAYER_DEFAULTS,
                { ...LAYER_DEFAULTS, on: { ...LAYER_DEFAULTS.on, "overlay.spots": false } }]);
  });
});

describe("(T1288) a saved Depth choice is read as Regulations, on purpose", () => {
  it("an old saved water.depth and an old saved Depth-contours switch restore to the defaults, the other saved choices kept", () => {
    const old = JSON.stringify({ show: "show.level", ground: "ground.satellite", water: "water.depth",
                                 on: { "overlay.spots": false, "overlay.contours": true, "overlay.private": true } });
    expect(restoreLayers(old)).toEqual({ show: "show.level", ground: "ground.satellite", water: "water.regulations",
      on: { ...LAYER_DEFAULTS.on, "overlay.spots": false, "overlay.private": true } });
    expect(RETIRED_LAYER_IDS).toEqual(["water.depth", "overlay.contours", "water.stocked"]);
    // what the maps would be handed from it: Regulations, and no depth group at all
    const vm = layersVM("map", restoreLayers(old), FED);
    expect([vm.effective.water, vm.effective.groups]).toEqual(["regulations", { ownership: true, obstacles: false, river_places: true }]);
  });
});

describe("(T1302) a saved Stocked choice is read as the default, on purpose", () => {
  it("an old saved water.stocked restores to Regulations, the other saved choices kept; Stocked is named in the retired list", () => {
    const old = JSON.stringify({ show: "show.level", ground: "ground.satellite", water: "water.stocked",
                                 on: { "overlay.spots": false, "overlay.private": true } });
    expect(restoreLayers(old)).toEqual({ show: "show.level", ground: "ground.satellite", water: "water.regulations",
      on: { ...LAYER_DEFAULTS.on, "overlay.spots": false, "overlay.private": true } });
    expect(RETIRED_LAYER_IDS).toEqual(["water.depth", "overlay.contours", "water.stocked"]);
    // an old saved Pools or Relief switch (the placeholder rows are gone) is not read at all
    expect(restoreLayers(JSON.stringify({ on: { "overlay.pools": true, "overlay.relief": true } }))).toEqual(LAYER_DEFAULTS);
  });
});

describe("waterLegend: the key to the colouring drawn", () => {
  const words = (rs: ReturnType<typeof waterLegend>) => rs.map((r) => `${Object.values(r.swatch).join(":")} = ${r.label}`);
  const rows = (w: "regulations" | "stocked") => words(waterLegend(w));
  it("each colouring, whole; a lake measure ends with what draws neutral and why; Depth's (the Info map's) is asked for by name", () => {
    expect([rows("regulations"), rows("stocked"), words(depthLegend(1)), words(depthLegend(0))]).toEqual([
      // (T54) the fourth: access, not regulation — in the regulations key only
      ["status:closed = Closed", "status:own = Its own rules", "status:base = Region rules only",
       "status:no_access = No public access"],
      ["stock:season = Last 4 months", "stock:year = 4–12 months ago", "stock:recent = 1–3 years ago",
       "stock:decade = 3–10 years ago", "stock:old = Over 10 years ago",
       "neutral = Not stocked, or no record. Streams and wetlands have no colour here. Stocking is recorded for lakes only."],
      ["survey:digitised = Depth lines drawn", "survey:sheet = Depth chart only. No depth lines.",
       "neutral = No depth lines. Streams and wetlands have no colour here. Depth lines are for lakes only."],
      ["survey:digitised = Depth lines drawn",
       "neutral = No depth lines. Streams and wetlands have no colour here. Depth lines are for lakes only."],
    ]);
  });
});

describe("(T1269) the lake file's own states are said, never 'No data yet' for a fault or a wait", () => {
  const e = (id: string) => LAYERS.find((x) => x.id === id)!;
  const WORDS = {
    loading: { state: "loading", reason: "Checking the lake data…" },
    failed: { state: "load-failed", reason: "This layer is off. The app could not load the lake data. This is an error in the app. The data is not missing." },
  };
  it("loading and failed beat no-data for a mode that needs values; a ready file with none is still no-data", () => {
    expect([availability(e("water.stocked"), { ...NONE, lakeFile: "loading" }), availability(e("water.stocked"), { ...NONE, lakeFile: "failed" }),
            availability(e("water.stocked"), NONE), availability(e("water.stocked"), { ...FED, lakeFile: "failed" }).state,
            availability(e("ground.satellite"), { ...NONE, lakeFile: "failed" }).state])
      .toEqual([WORDS.loading, WORDS.failed, { state: "no-data", reason: expect.stringContaining("No data yet") }, "ok", "ok"]);
  });

  it("a mode that is not ready cannot be chosen, whatever the reason", () => {
    expect([chooseLayer(LAYER_DEFAULTS, "water.stocked", { ...NONE, lakeFile: "loading" }).water,
            chooseLayer(LAYER_DEFAULTS, "water.stocked", { ...NONE, lakeFile: "failed" }).water]).toEqual(["water.regulations", "water.regulations"]);
  });

  it("WHEN IT IS READ: the Info map open (the Layers sheet asks nothing, T1401), or the kept choice is a lake colouring (Stocked; Depth is no kept choice, T1288); a fresh start with neither asks nothing", () => {
    expect([wantsLakeFacts(LAYER_DEFAULTS, false), wantsLakeFacts(LAYER_DEFAULTS, true),
            wantsLakeFacts({ ...LAYER_DEFAULTS, water: "water.depth" }, false), wantsLakeFacts({ ...LAYER_DEFAULTS, water: "water.stocked" }, false),
            wantsLakeFacts({ ...LAYER_DEFAULTS, ground: "ground.satellite" }, false)]).toEqual([false, true, false, true, false]);
  });
});

describe("(T1411, T1501) the Corridors row: phones only, a layer of its own", () => {
  const row = (corridors?: false | number) => layersVM("map", LAYER_DEFAULTS, { ...NONE, corridors }).ground.tiles
    .filter((t) => t.id === "ground.corridors").map((t) => `${t.label} · ${t.note} · ${t.tag} · ${t.enabled}`);
  it("the web (no corridors) lists no Corridors row; a phone's says how many it keeps", () => {
    const words = "Corridors · Close-up photos of rivers. Download them to use offline.";
    expect([row(false), row(0), row(undefined), row(2)]).toEqual([[], [`${words} · None saved · true`],
      [`${words} · None saved · true`], [`${words} · 2 saved · true`]]);
  });

  // (T1501, owner 2026-12-11: "they still go to the offline maps area for corridors instead of having it show the right layer")
  it("pressed, it is chosen like Map and Satellite: the default map's ground, with the corridors drawn", () => {
    const c = chooseLayer(LAYER_DEFAULTS, "ground.corridors", { ...NONE, corridors: 1 });
    const vm = layersVM("map", c, { ...NONE, corridors: 1 });
    expect([c.ground, vm.effective.basemap, vm.effective.corridors, vm.ground.tiles.filter((t) => t.chosen).map((t) => t.id)])
      .toEqual(["ground.corridors", "map", true, ["ground.corridors"]]);
    // Map and Satellite draw no corridors
    for (const ground of ["ground.map", "ground.satellite"])
      expect(layersVM("map", { ...LAYER_DEFAULTS, ground }, { ...NONE, corridors: 1 }).effective.corridors).toBe(false);
  });

  it("where the build has none (the web), it is never chosen, and a kept choice of it draws the Map", () => {
    expect(chooseLayer(LAYER_DEFAULTS, "ground.corridors", { ...NONE, corridors: false })).toBe(LAYER_DEFAULTS);
    const vm = layersVM("map", { ...LAYER_DEFAULTS, ground: "ground.corridors" }, { ...NONE, corridors: false });
    expect([vm.effective.basemap, vm.effective.corridors, vm.ground.tiles.filter((t) => t.chosen).map((t) => t.id)])
      .toEqual(["map", false, ["ground.map"]]);
  });
});

describe("the Spots switch (T1607 item 3, owner 2026-12-05: spots never on the shipped web)", () => {
  it("is listed on every map where the build has spots, and on none where it has none (the web)", () => {
    for (const view of ["map", "conditions", "info"] as const) {
      expect(layersVM(view, LAYER_DEFAULTS, NONE).overlays.rows.map((r) => r.id), view).toContain("overlay.spots");
      const web = layersVM(view, LAYER_DEFAULTS, { ...NONE, spots: false });
      expect(web.overlays.rows.map((r) => r.id), view).not.toContain("overlay.spots");
      expect(web.effective.pins.spots, view).toBe(false);
    }
  });
});

describe("(T1825) a water's own maps hold no switches, and draw none", () => {
  const all = { ...LAYER_DEFAULTS, on: { "overlay.private": true, "overlay.obstacles": true } };
  it("their sheet is the ground alone, whatever is on for the big map", () => {
    const vm = groundOnly(layersVM("info", all, NONE));
    expect([vm.ground.tiles.map((t) => t.label), vm.overlays.rows, vm.tab.rows]).toEqual([["Map", "Satellite", "Corridors"], [], []]);
  });
  it("groundGroups turns off what the switches turn on and leaves the rest", () => {
    const { groups } = layersVM("map", all, NONE).effective;
    expect(groups).toEqual({ ownership: true, obstacles: true, river_places: true });
    expect(groundGroups({ ...groups, depth: true })).toEqual({ ownership: false, obstacles: false, river_places: false, depth: true });
  });
});
