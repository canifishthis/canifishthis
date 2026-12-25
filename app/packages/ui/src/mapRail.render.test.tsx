/**
 * The map rail (owner 2026-10-21): the Spots menu's view model, whole, and the hook behind the rail — the provisional
 * pin a long press drops (Cancel leaves nothing; Continue is the ONE add page, at the pin) and where "Show" sends the
 * map. (T1315: the ways to add one — my location, pick on the map, coordinates — are the add page's own, `addSpot.render.test`.)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { spotOf, type Spot, type VisitSpot } from "@app/data/spots";
import { mapPointTap, spotsMenu, useMapRail, type MapRail } from "./mapRail";
import { HOME, reduce, type Route, type RouteAction } from "./route";

afterEach(cleanup);
// (T819) a list row's day names its year only when it is not this one: the clock's DATE is held in 2026
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-11-16T12:00:00Z"), toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });

const VISIT = new Date(2026, 7, 30, 23, 30).getTime();
const spot = (over: Partial<VisitSpot> = {}): Spot => spotOf({
  id: "s1", visitId: over.id ?? "s1", createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat: 49.0974, lon: -121.9675,
  item: null, waterName: null, title: "Tamihi run", about: "", folder: null, rating: null, clarity: null, notes: "",
  photos: [], reading: null, weather: null, trace: null, panel: null,
  ...over,
});

describe("spotsMenu", () => {
  it("your spots as rows, Add (one button), the stale line", () => {
    const vm = spotsMenu([spot({ photos: ["photos/s1-1.jpg"] }), spot({ id: "s2", title: "", waterName: "Vedder River",
                                                                        weather: { at: "x" } as never })],
                         { canAdd: true, canRefresh: true });
    expect(vm).toEqual({
      title: "Spots", error: null, empty: null,
      rows: [
        { id: "s1", title: "Tamihi run", lines: "Sun 30 Aug\nNo gauge",
          photo: "photos/s1-1.jpg", showLabel: "Show Tamihi run on the map" },
        { id: "s2", title: "Vedder River", lines: "Sun 30 Aug\nNo gauge",
          photo: null, showLabel: "Show Vedder River on the map" },
      ],
      count: 2,
      stale: "2 spots are missing the weather or the flow from the day they were pinned, or the week before it.",
      add: { label: "Add", a11yLabel: "Add a spot" },
      folders: null,
    });
  });

  it("(T1732) a Refresh that got nothing is answered after the line that offers it", () => {
    const line = (refreshNone: "offline" | "failed" | null) => spotsMenu([spot()], { canAdd: true, canRefresh: true, refreshNone }).stale;
    const base = "1 spot is missing the weather or the flow from the day it was pinned, or the week before it.";
    expect([line(null), line("offline"), line("failed")]).toEqual([base,
      `${base} You have no connection now. The app gets it when you are back online.`,
      `${base} The app could not get it now. Try again later.`]);
  });

  it("(T1317 E) a spot with no visit: its water and \"No visit yet\", no day, no flow, no picture; not stale", () => {
    const bare = (over: Partial<VisitSpot>): Spot => ({ ...spot(over), visits: [] });
    const vm = spotsMenu([bare({ waterName: "Vedder River" }), bare({ id: "s2", title: "", waterName: "Vedder River" })],
                         { canAdd: true, canRefresh: true });
    expect([vm.rows.map((r) => [r.title, r.lines, r.photo]), vm.stale]).toEqual([[
      ["Tamihi run", "Vedder River\nNo visit yet", null],
      ["Vedder River", "No visit yet", null],                 // the name is the water already: said once
    ], null]);
  });

  it("none yet: what a spot is; unreadable: said, never an empty list; no saving: no Add", () => {
    expect([spotsMenu([], { canAdd: true, canRefresh: true }).empty,
            spotsMenu([spot()], { error: "The saved spots could not be read.", canAdd: true, canRefresh: true }),
            spotsMenu([spot()], { canAdd: false, canRefresh: false }).add]).toEqual([
      { title: "No spots yet",
        body: "Save the places you fish. A spot keeps the water, the day, the river and weather, your notes and your photos."
          + "\nTap Add at the top, or press and hold the map.\nSpots are saved on this phone and in the phone's backup. "
          + "They are not on the website yet." },
      { title: "Spots", error: "The saved spots could not be read.", empty: null, rows: [], count: 0, stale: null,
        add: { label: "Add", a11yLabel: "Add a spot" }, folders: null },
      null,
    ]);
  });
});

function Probe({ go, out, route = HOME, seen }: {
  go: (a: RouteAction) => void; out: { r?: MapRail }; route?: Route; seen?: string[];
}) {
  out.r = useMapRail(go, route);
  const r = out.r;
  const line = `drop:${r.drop ? `${r.drop.lat},${r.drop.lon}` : "-"} fly:${r.fly ? r.fly.key : "-"}`;
  seen?.push(line);
  return <p>{line}</p>;
}
const SPOTS = reduce(HOME, { type: "tab", tab: "spots" });
const rig = (_unused: null = null, route: Route = HOME) => {
  const acts: RouteAction[] = [];
  const out: { r?: MapRail } = {};
  const view = render(<Probe go={(a) => acts.push(a)} out={out} route={route} />);
  const at = (r: Route) => view.rerender(<Probe go={(a) => acts.push(a)} out={out} route={r} />);
  return { acts, out, at, text: () => view.container.textContent };
};

describe("useMapRail", () => {
  it("a long press drops a provisional pin; Cancel removes it and nothing is added", () => {
    const { acts, out, text } = rig();
    act(() => out.r!.pressLong(49.1, -121.9));
    const dropped = text();
    act(() => out.r!.cancelDrop());
    expect([dropped, text(), acts]).toEqual([
      "drop:49.1,-121.9 fly:-", "drop:- fly:-", []]);
  });

  it("Continue is the one add page, started at the pin (its step 2), and the pin goes with it", () => {
    const { acts, out, text } = rig();
    act(() => out.r!.pressLong(49.1, -121.9));
    act(() => out.r!.continueDrop());
    expect([text(), acts]).toEqual(["drop:- fly:-",
                                    [{ type: "addSpot", at: { lat: 49.1, lon: -121.9 } }]]);
  });

  it("(T1315) Add is the add page at its first step: the route's addSpot with no point", () => {
    const { acts, out } = rig();
    act(() => out.r!.add());
    expect(acts).toEqual([{ type: "addSpot" }]);
  });

  it("(T1315) addVisit is the add page at step 3 for that spot: the route's addSpot with visitOf", () => {
    const { acts, out } = rig();
    act(() => out.r!.addVisit("s1"));
    expect(acts).toEqual([{ type: "addSpot", visitOf: "s1" }]);
  });

  it("Show goes to the Map tab, frames the spot, and moves again each time", () => {
    const { acts, out, text } = rig(null, SPOTS);
    act(() => out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    const first = text();
    const box = out.r!.fly!.bbox.map((v) => v.toFixed(4));
    act(() => out.r!.show({ id: "s1", lat: 49.0974, lon: -121.9675 }));
    expect([acts, first, box, text()]).toEqual([
      [{ type: "tab", tab: "map" }, { type: "tab", tab: "map" }],
      "drop:- fly:spot:s1:1",
      ["-121.9730", "49.0938", "-121.9620", "49.1010"],
      "drop:- fly:spot:s1:2"]);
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
      "drop:- fly:spot:s1:1",
      "drop:49.1,-121.9 fly:spot:s1:1",
      ["drop:- fly:-"]]);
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
    act(() => onMap.out.r!.listSpots(["s1", "s2"]));
    act(() => onWater.out.r!.listSpots(["s1", "s2"]));
    expect([onMap.acts, onWater.acts, onWater.acts.reduce(reduce, water as Route)]).toEqual([
      [{ type: "tab", tab: "spots" }], [{ type: "close" }, { type: "tab", tab: "spots" }], SPOTS]);
  });

  it("(T1838) the spots that group names stay for the Spots tab: back from one of them they are still there; Back, or another tab, " +
     "leaves them; a deleted one leaves the page, and one spot left is no place page", () => {
    const { acts, out, at } = rig(null, HOME);
    act(() => out.r!.listSpots(["s1", "s2"]));
    at(acts.reduce(reduce, HOME as Route));
    const listed = out.r!.placed;
    const spot = reduce(SPOTS, { type: "openSpot", id: "s1" });
    at(spot);
    at(reduce(spot, { type: "back" }));
    const back = out.r!.placed;
    at(HOME);
    at(SPOTS);
    const away = out.r!.placed;
    act(() => out.r!.listSpots(["s1", "s2"]));
    act(() => out.r!.leavePlaced());
    expect([listed, back, away, out.r!.placed]).toEqual([["s1", "s2"], ["s1", "s2"], null, null]);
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
    expect([acts, seen[seen.length - 1]]).toEqual([[{ type: "tab", tab: "map" }], "drop:- fly:spot:s1:1"]);
  });
});

describe("(T145) mapPointTap: what a tap on a map, off every spot, does", () => {
  it("a wide search closes and the selection clears — each only when there is one; nothing to do, no listener", () => {
    const calls: string[] = [];
    const rail = (selected: string | null) => ({ selected, deselect: () => { calls.push("deselect"); } });
    const close = () => { calls.push("close search"); };
    const run = (f: ((lat: number, lon: number) => void) | undefined) => {
      calls.length = 0;
      if (f === undefined) return "no listener";
      f(49, -122);
      return calls.join(" + ");
    };
    expect([run(mapPointTap(rail("s1"), close)), run(mapPointTap(rail("s1"), null)),
            run(mapPointTap(rail(null), close)), run(mapPointTap(rail(null), null))]).toEqual([
      "close search + deselect", "deselect", "close search", "no listener"]);
  });
});
