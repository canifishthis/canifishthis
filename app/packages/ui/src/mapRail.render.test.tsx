/**
 * The map rail (owner 2026-10-21): the Spots menu's view model, whole, and the hook behind the rail — the provisional
 * pin a long press drops (Cancel leaves nothing; Continue is the ONE capture, at the pin), the ways to add a spot, and
 * where "Show" sends the map. Every add ends as the route's own `addSpot` at a point.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { MY_LOCATION, environmentError, setFailureSink } from "@app/core";
import { spotOf, type Spot, type VisitSpot } from "@app/data/spots";
import { mapPointTap, spotsMenu, useMapRail, type Locate, type LocatePermission, type MapRail } from "./mapRail";
import { HOME, reduce, type Route, type RouteAction } from "./route";

afterEach(cleanup);
// (T819) a list row's day names its year only when it is not this one: the clock's DATE is held in 2026
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-11-16T12:00:00Z"), toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });
const settle = () => act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); });

const VISIT = new Date(2026, 7, 30, 23, 30).getTime();
const spot = (over: Partial<VisitSpot> = {}): Spot => spotOf({
  id: "s1", visitId: over.id ?? "s1", createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat: 49.0974, lon: -121.9675,
  item: null, waterName: null, title: "Tamihi run", about: "", folder: null, rating: null, clarity: null, notes: "",
  photos: [], reading: null, weather: null, trace: null, panel: null,
  ...over,
});

describe("spotsMenu", () => {
  it("your spots as rows, the two ways to add (your location, granted; pick on the map), the stale line", () => {
    const vm = spotsMenu([spot({ photos: ["photos/s1-1.jpg"] }), spot({ id: "s2", title: "", waterName: "Vedder River",
                                                                        weather: { at: "x" } as never })],
                         { canAdd: true, canRefresh: true, permission: "granted" });
    expect(vm).toEqual({
      title: "Spots", error: null, empty: null,
      rows: [
        { id: "s1", title: "Tamihi run", lines: "Sun 30 Aug\nNo gauge",
          photo: "photos/s1-1.jpg", showLabel: "Show Tamihi run on the map" },
        { id: "s2", title: "Vedder River", lines: "Sun 30 Aug\nNo gauge",
          photo: null, showLabel: "Show Vedder River on the map" },
      ],
      stale: "2 spots are missing the weather or the flow from the day they were pinned, or the week before it.",
      adds: [{ k: "mine", label: "At my location", detail: "" },
             { k: "pick", label: "Pick on the map", detail: "Go to the map and tap the place" }],
      note: null,
    });
  });

  it("your location: offered when granted, said to ask when the platform would; refused or absent, not offered AND " +
     "said why; still asking, nothing said; pick on the map always", () => {
    const kinds = (["granted", "prompt", "denied", "unavailable", null] as (LocatePermission | null)[])
      .map((permission) => {
        const vm = spotsMenu([], { canAdd: true, canRefresh: false, permission });
        return `${vm.adds.map((a) => `${a.k}${a.detail ? `(${a.detail})` : ""}`).join(" ")} | ${vm.note ?? "-"}`;
      });
    expect(kinds).toEqual([
      "mine pick(Go to the map and tap the place) | -",
      "mine(Asks for your location first) pick(Go to the map and tap the place) | -",
      "pick(Go to the map and tap the place) | Location access is turned off for this app, so At my location is not offered.",
      "pick(Go to the map and tap the place) | Your location is not available here, so At my location is not offered.",
      "pick(Go to the map and tap the place) | -"]);
  });

  it("none yet: what a spot is; unreadable: said, never an empty list; no saving: no way to add", () => {
    expect([spotsMenu([], { canAdd: true, canRefresh: true, permission: null }).empty,
            spotsMenu([spot()], { error: "The saved spots could not be read.", canAdd: true, canRefresh: true,
                                  permission: null }),
            spotsMenu([spot()], { canAdd: false, canRefresh: false, permission: "granted" }).adds]).toEqual([
      { title: "No spots yet",
        body: "Save the places you fish: the water, the day, how the river and the weather were, and your notes and photos."
          + "\nAdd one below, or press and hold the map.\nSaved on this phone and in its backup. Not on the website yet." },
      { title: "Spots", error: "The saved spots could not be read.", empty: null, rows: [], stale: null,
        adds: [{ k: "pick", label: "Pick on the map", detail: "Go to the map and tap the place" }], note: null },
      [],
    ]);
  });
});

function Probe({ go, locate, out, route = HOME, seen }: {
  go: (a: RouteAction) => void; locate?: Locate | null; out: { r?: MapRail }; route?: Route; seen?: string[];
}) {
  out.r = useMapRail(go, locate ?? null, route);
  const r = out.r;
  const line = `drop:${r.drop ? `${r.drop.lat},${r.drop.lon}` : "-"} perm:${r.permission ?? "-"}` +
               ` err:${r.error ?? "-"} fly:${r.fly ? r.fly.key : "-"}`;
  seen?.push(line);
  return <p>{line}</p>;
}
const SPOTS = reduce(HOME, { type: "tab", tab: "spots" });
const rig = (locate?: Locate | null, route: Route = HOME) => {
  const acts: RouteAction[] = [];
  const out: { r?: MapRail } = {};
  const view = render(<Probe go={(a) => acts.push(a)} locate={locate} out={out} route={route} />);
  const at = (r: Route) => view.rerender(<Probe go={(a) => acts.push(a)} locate={locate} out={out} route={r} />);
  return { acts, out, at, text: () => view.container.textContent };
};

describe("useMapRail", () => {
  it("a long press drops a provisional pin; Cancel removes it and nothing is added", () => {
    const { acts, out, text } = rig();
    act(() => out.r!.pressLong(49.1, -121.9));
    const dropped = text();
    act(() => out.r!.cancelDrop());
    expect([dropped, text(), acts]).toEqual([
      "drop:49.1,-121.9 perm:- err:- fly:-", "drop:- perm:- err:- fly:-", []]);
  });

  it("Continue is the one capture, started at the pin, and the pin goes with it", () => {
    const { acts, out, text } = rig();
    act(() => out.r!.pressLong(49.1, -121.9));
    act(() => out.r!.continueDrop());
    expect([text(), acts]).toEqual(["drop:- perm:- err:- fly:-",
                                    [{ type: "addSpot", at: { lat: 49.1, lon: -121.9 } }]]);
  });

  it("(T48) the Spots TAB asks the platform's permission each time it is entered, never the location itself", async () => {
    const asked: string[] = [];
    const locate: Locate = { permission: async () => { asked.push("permission"); return "prompt"; },
                             here: async () => { asked.push("here"); return { lat: 0, lon: 0 }; } };
    const { at, text } = rig(locate);
    await settle();
    const onMap = [text(), [...asked]];
    at(SPOTS);
    await settle();
    at(HOME);
    at(SPOTS);
    await settle();
    expect([onMap, text(), asked]).toEqual([["drop:- perm:- err:- fly:-", []],
                                            "drop:- perm:prompt err:- fly:-", ["permission", "permission"]]);
  });

  it("At my location: the capture where the device is; a failure is said on the tab and nothing starts", async () => {
    let fail = false;
    const locate: Locate = { permission: async () => "granted",
                             here: async () => { if (fail) throw new Error("timeout"); return { lat: 50, lon: -120 }; } };
    const { acts, out, text } = rig(locate, SPOTS);
    await act(async () => { await out.r!.addMine(); });
    const ok = [text(), [...acts]];
    fail = true;
    await act(async () => { await out.r!.addMine(); });
    expect([ok, text(), acts.length]).toEqual([
      ["drop:- perm:granted err:- fly:-", [{ type: "addSpot", at: { lat: 50, lon: -120 } }]],
      "drop:- perm:granted err:Your location could not be read, so no spot was started. fly:-", 1]);
  });

  it("(T723 G5) the fix's accuracy rides on the point the capture starts at", async () => {
    const locate: Locate = { permission: async () => "granted", here: async () => ({ lat: 50, lon: -120, accuracy: 3000 }) };
    const { acts, out } = rig(locate, SPOTS);
    await act(async () => { await out.r!.addMine(); });
    expect(acts).toEqual([{ type: "addSpot", at: { lat: 50, lon: -120, accuracy: 3000 } }]);
  });

  it("(T723 G6) At my location refused: the line says location is off, and a refusal is not reported", async () => {
    const reported: unknown[] = [];
    const undo = setFailureSink((e) => reported.push(e));
    const locate: Locate = { permission: async () => "granted",
                             here: async () => { throw environmentError(new Error("location permission refused")); } };
    const { out, text } = rig(locate, SPOTS);
    await act(async () => { await out.r!.addMine(); });
    undo();
    expect([text(), reported]).toEqual([
      "drop:- perm:granted err:Location is off for this app. Turn it on in your device settings, then tap again. fly:-", []]);
  });

  it("(T864) At my location far outside B.C. (Toronto, null island): no spot starts there; the far line is said", async () => {
    const reported: unknown[] = [];
    const undo = setFailureSink((e) => reported.push(e));
    const fixes = [{ lat: 43.65, lon: -79.38 }, { lat: 0, lon: 0 }, { lat: 48.75, lon: -122.48 }];
    const locate: Locate = { permission: async () => "granted", here: async () => fixes.shift()! };
    const { acts, out, text } = rig(locate, SPOTS);
    const said: string[] = [];
    for (let i = 0; i < 3; i++) { await act(async () => { await out.r!.addMine(); }); said.push(text()); }
    undo();
    const far = `drop:- perm:granted err:${MY_LOCATION.far} fly:-`;
    // a border town (Bellingham) still starts one, as before
    expect([said, acts, reported]).toEqual([[far, far, "drop:- perm:granted err:- fly:-"],
                                            [{ type: "addSpot", at: { lat: 48.75, lon: -122.48 } }], []]);
  });

  it("Show goes to the Map tab, frames the spot, and moves again each time", () => {
    const { acts, out, text } = rig(null, SPOTS);
    act(() => out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    const first = text();
    const box = out.r!.fly!.bbox.map((v) => v.toFixed(4));
    act(() => out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    expect([acts, first, box, text()]).toEqual([
      [{ type: "tab", tab: "map" }, { type: "tab", tab: "map" }],
      "drop:- perm:- err:- fly:spot:s1:1",
      ["-121.9730", "49.0938", "-121.9620", "49.1010"],
      "drop:- perm:- err:- fly:spot:s1:2"]);
  });

  it("PICK ON THE MAP (owner 2026-10-22): from the Spots tab, the Map tab in pick mode; the first tap there places the " +
     "provisional pin and ends pick mode; Continue is the one capture at that point", () => {
    const { acts, out, at, text } = rig(null, SPOTS);
    act(() => out.r!.pick());
    const asked = [...acts];
    at(HOME);
    const picking = [out.r!.picking, text()];
    act(() => out.r!.tapPick(49.2, -122.1));
    const tapped = [out.r!.picking, text()];
    act(() => out.r!.tapPick(49.3, -122.3));        // pick mode is over: a later tap is the map's own again
    act(() => out.r!.continueDrop());
    expect([asked, picking, tapped, out.r!.picking, acts]).toEqual([
      [{ type: "tab", tab: "map" }],
      [true, "drop:- perm:- err:- fly:-"],
      [false, "drop:49.2,-122.1 perm:- err:- fly:-"],
      false,
      [{ type: "tab", tab: "map" }, { type: "addSpot", at: { lat: 49.2, lon: -122.1 } }]]);
  });

  it("pick mode: Cancel leaves it with nothing; the route moving anywhere else forgets it; a long press ends it too", () => {
    const { acts, out, at, text } = rig(null, HOME);
    act(() => out.r!.pick());                       // already on the Map tab: no move
    const on = out.r!.picking;
    act(() => out.r!.cancelPick());
    const cancelled = [out.r!.picking, text()];
    act(() => out.r!.pick());
    at(reduce(HOME, { type: "tab", tab: "conditions" }));
    const moved = out.r!.picking;
    at(HOME);
    const back = out.r!.picking;
    act(() => out.r!.pick());
    act(() => out.r!.pressLong(49.1, -121.9));
    expect([on, cancelled, moved, back, [out.r!.picking, text()], acts]).toEqual([
      true, [false, "drop:- perm:- err:- fly:-"], false, false, [false, "drop:49.1,-121.9 perm:- err:- fly:-"], []]);
  });

  it("the route moving anywhere forgets the pin and the framing — on that same render, so a map remounted on return is " +
     "never framed on an old spot again — EXCEPT the Show it was asked for, which lands on the Map tab", () => {
    const seen: string[] = [];
    const out: { r?: MapRail } = {};
    const at = (route: Route) => <Probe go={() => {}} out={out} route={route} seen={seen} />;
    const { rerender } = render(at(SPOTS));
    act(() => out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    rerender(at(HOME));                                       // Show's own move: the framing survives it
    const landed = seen[seen.length - 1];
    act(() => out.r!.pressLong(49.1, -121.9));
    const before = seen[seen.length - 1];
    seen.length = 0;
    const spotOpen = reduce(HOME, { type: "openSpot", id: "s2" });
    rerender(at(spotOpen));
    rerender(at(reduce(spotOpen, { type: "back" })));
    const conditions = reduce(HOME, { type: "tab", tab: "conditions" });
    rerender(at(conditions));
    expect([landed, before, [...new Set(seen)]]).toEqual([
      "drop:- perm:- err:- fly:spot:s1:1",
      "drop:49.1,-121.9 perm:- err:- fly:spot:s1:1",
      ["drop:- perm:- err:- fly:-"]]);
  });

  it("(T131) A PIN TAPPED opens its spot over the map it is on; back there, that spot is the selected pin; any other " +
     "move forgets it", () => {
    const { acts, out, at } = rig(null, HOME);
    const before = out.r!.selected;
    act(() => out.r!.openPin("s2"));
    const spot = reduce(HOME, acts[0]!);
    at(spot);
    const over = out.r!.selected;
    at(reduce(spot, { type: "back" }));
    const back = out.r!.selected;
    at(reduce(HOME, { type: "tab", tab: "conditions" }));
    const moved = out.r!.selected;
    at(HOME);
    expect([before, acts, over, back, moved, out.r!.selected]).toEqual([
      null, [{ type: "openSpot", id: "s2" }], null, "s2", null, null]);
  });

  it("(T131) on a WATER'S map the same: the spot over the water, and selected when back on the water", () => {
    const water = reduce(HOME, { type: "openWater", item: "gnis:3062" as never, view: "map" });
    const { acts, out, at } = rig(null, water);
    act(() => out.r!.openPin("s1"));
    const spot = reduce(water, acts[0]!);
    at(spot);
    at(reduce(spot, { type: "back" }));
    expect([acts, spot.mode === "water" && spot.spot, out.r!.selected]).toEqual([[{ type: "openSpot", id: "s1" }], "s1", "s1"]);
  });

  it("(T131) the spot Show framed is the selected pin while the framing holds; a provisional pin is no spot", () => {
    const { out, at } = rig(null, SPOTS);
    act(() => out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    at(HOME);
    const shown = [out.r!.selected, out.r!.marker(true), out.r!.marker(false)];
    act(() => out.r!.pressLong(49.1, -121.9));
    expect([shown, [out.r!.selected, out.r!.marker(true)]]).toEqual([
      ["s1", null, { lat: 49.0974, lon: -121.9675 }],
      ["s1", { lat: 49.1, lon: -121.9 }]]);
  });

  it("(T131) a group no zoom parts opens the Spots list: from a browse map the tab; from a water's map, out of the " +
     "water to it", () => {
    const water = reduce(HOME, { type: "openWater", item: "gnis:3062" as never, view: "map" });
    const onMap = rig(null, HOME), onWater = rig(null, water);
    act(() => onMap.out.r!.listSpots());
    act(() => onWater.out.r!.listSpots());
    expect([onMap.acts, onWater.acts, onWater.acts.reduce(reduce, water as Route)]).toEqual([
      [{ type: "tab", tab: "spots" }], [{ type: "close" }, { type: "tab", tab: "spots" }], SPOTS]);
  });

  it("(T145) THE MAP TAPPED OFF A SPOT clears the selected pin — the one opened from its pin, and the one Show " +
     "framed — and nothing else: Show's framing and the route stay; a later pin tap selects again", () => {
    const opened = rig(null, HOME);
    act(() => opened.out.r!.openPin("s2"));
    const spot = reduce(HOME, opened.acts[0]!);
    opened.at(spot);
    opened.at(reduce(spot, { type: "back" }));
    const before = opened.out.r!.selected;
    act(() => opened.out.r!.deselect());
    const after = opened.out.r!.selected;
    act(() => opened.out.r!.openPin("s1"));
    const shown = rig(null, SPOTS);
    act(() => shown.out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    shown.at(HOME);
    const framed = [shown.out.r!.selected, shown.out.r!.fly?.key];
    act(() => shown.out.r!.deselect());
    expect([before, after, opened.acts.length, opened.acts[1], framed,
            [shown.out.r!.selected, shown.out.r!.fly?.key, shown.out.r!.marker(false)]]).toEqual([
      "s2", null, 2, { type: "openSpot", id: "s1" }, ["s1", "spot:s1:1"],
      [null, "spot:s1:1", { lat: 49.0974, lon: -121.9675 }]]);
  });

  it("a spot's own Show (its screen, over any tab) lands on the Map tab the same way", () => {
    const seen: string[] = [];
    const out: { r?: MapRail } = {};
    const acts: RouteAction[] = [];
    const at = (route: Route) => <Probe go={(a) => acts.push(a)} out={out} route={route} seen={seen} />;
    const spotOnCond = reduce(reduce(HOME, { type: "tab", tab: "conditions" }), { type: "openSpot", id: "s1" });
    const { rerender } = render(at(spotOnCond));
    act(() => out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    rerender(at(reduce(spotOnCond, acts[0]!)));
    expect([acts, seen[seen.length - 1]]).toEqual([[{ type: "tab", tab: "map" }], "drop:- perm:- err:- fly:spot:s1:1"]);
  });
});

describe("(T145) mapPointTap: what a tap on a map, off every spot, does", () => {
  it("pick mode: the new spot's place, only; else a wide search closes and the selection clears — each only when " +
     "there is one; nothing to do, no listener", () => {
    const calls: string[] = [];
    const rail = (picking: boolean, selected: string | null) => ({
      picking, selected, tapPick: (lat: number, lon: number) => { calls.push(`pick ${lat},${lon}`); },
      deselect: () => { calls.push("deselect"); } });
    const close = () => { calls.push("close search"); };
    const run = (f: ((lat: number, lon: number) => void) | undefined) => {
      calls.length = 0;
      if (f === undefined) return "no listener";
      f(49, -122);
      return calls.join(" + ");
    };
    expect([run(mapPointTap(rail(true, "s1"), close)), run(mapPointTap(rail(false, "s1"), close)),
            run(mapPointTap(rail(false, "s1"), null)), run(mapPointTap(rail(false, null), close)),
            run(mapPointTap(rail(false, null), null))]).toEqual([
      "pick 49,-122", "close search + deselect", "deselect", "close search", "no listener"]);
  });
});
