/**
 * (T1317 review) THE ADD PAGE'S HOOK, where the drawn page cannot reach: a save asked for with no point set (the steps never
 * allow one) is SAID on the page and reported, never a press that does nothing (AGENTS W46). The drawn flow is
 * `ui-native/src/add/AddSpot.test.tsx`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { setFailureSink } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import type { PickedWater } from "./capture";
import type { Locate } from "./mapRail";
import type { StartWater } from "./startWater";
import { useAddSpot, type AddSpotApi } from "./addSpot";

afterEach(cleanup);

function Probe({ out }: { out: { api?: AddSpotApi } }) {
  out.api = useAddSpot({ source: {} as WaterSource, at: null, visitOf: null, spots: [], locate: null,
                         onSaved: () => { throw new Error("nothing is saved with no point"); }, onVisitSaved: () => {}, onCancel: () => {}, onAllSpots: () => {} });
  return null;
}

describe("useAddSpot: a save with no point", () => {
  it.each(["skip", "skipAnyway", "save"] as const)("%s: said on the page and reported, nothing saved", async (how) => {
    const reported: unknown[] = [];
    const stop = setFailureSink((e) => { reported.push(e); });
    const out: { api?: AddSpotApi } = {};
    render(<Probe out={out} />);
    expect(out.api!.noPoint).toBeNull();
    await act(async () => { await out.api![how](); });
    stop();
    expect([out.api!.noPoint, reported.map((e) => (e as Error).message)]).toEqual([
      "This spot has no place yet, so it was not saved. Go back to step 1 and say where it is.",
      ["add: a spot was asked to be saved with no point set"]]);
  });
});

/** the hook with a fix that comes only when told to, and waters read one by one */
function mountHook(over: Partial<Parameters<typeof useAddSpot>[0]> = {}) {
  const out: { api?: AddSpotApi } = {};
  function P() {
    out.api = useAddSpot({ source: {} as WaterSource, at: null, visitOf: null, spots: [], locate: null, onSaved: () => {}, onVisitSaved: () => {}, onCancel: () => {}, onAllSpots: () => {}, ...over });
    return null;
  }
  render(<P />);
  return out;
}
const PARK = { lat: 49.2, lon: -122.2 };

describe("(T2099) from a water's own page", () => {
  const picked = (section: number, item = "gnis:1") => ({ section, item, name: "Long River", lit: [1, 2] }) as unknown as PickedWater;
  const shape = (w: number, e: number) => ({ box: [w, 49, e, 49] as const, line: [{ lat: 49, lon: w }, { lat: 49, lon: e }] });
  const startWater = { water: picked(9), box: [-124, 49, -122, 49], at: null,
                       near: [{ sid: 1, shape: shape(-124, -123) }, { sid: 2, shape: shape(-123, -122) }], on: 0 } as unknown as StartWater;
  const source = { waterFor: async (s: number) => (s === 77 ? { item: "gnis:2", name: "Other Creek", kind: "stream" } : { item: "gnis:1", name: "Long River", kind: "stream" }),
                   water: async () => ({ sections: [1, 2] }) } as unknown as WaterSource;

  it("the map is open with that water picked; Cancel there leaves at once, a later map's Cancel is the steps", () => {
    const onCancel = vi.fn();
    const out = mountHook({ startWater, onCancel });
    expect([out.api!.view, out.api!.nav.step, out.api!.water?.name, out.api!.point]).toEqual([{ kind: "pick", only: "both" }, 1, "Long River", null]);
    act(() => out.api!.pickPoint({ lat: 49.01, lon: -122.2 }));
    act(() => out.api!.cancelPick());
    expect(onCancel).toHaveBeenCalledTimes(1);
    const later = mountHook({ startWater, onCancel });
    act(() => later.api!.pickPoint({ lat: 49.01, lon: -122.2 }));
    act(() => later.api!.pickDone());
    act(() => later.api!.setView({ kind: "pick", only: "point" }));
    act(() => later.api!.cancelPick());
    expect([onCancel.mock.calls.length, later.api!.view, later.api!.nav.step]).toEqual([1, { kind: "steps" }, 2]);
  });
  it("a place beside the river takes the nearest part's readings; a tap on a line says its own, and one on another water changes the water", async () => {
    const out = mountHook({ startWater, source });
    act(() => out.api!.pickPoint({ lat: 49.002, lon: -123.6 }));
    expect(out.api!.water).toEqual(picked(9));                     // the part the page showed: the section it was opened at
    act(() => out.api!.pickPoint({ lat: 49.002, lon: -122.2 }));
    expect(out.api!.water).toEqual(picked(2));
    act(() => out.api!.pickPoint({ lat: 49.002, lon: -123.7 }));
    expect(out.api!.water).toEqual(picked(9));
    await act(async () => { await out.api!.pickWater(source, 5 as SectionId); });
    act(() => out.api!.pickPoint({ lat: 49.002, lon: -123.6 }));
    expect(out.api!.water).toEqual(picked(5));                     // the same part: the line that was tapped stays
    // MUTATION: a tapped line taken for the page's own part -> a place back in that part keeps the other part's readings
    act(() => out.api!.pickPoint({ lat: 49.002, lon: -122.2 }));
    await act(async () => { await out.api!.pickWater(source, 6 as SectionId); });
    act(() => out.api!.pickPoint({ lat: 49.002, lon: -123.6 }));
    expect(out.api!.water).toEqual(picked(9));
    await act(async () => { await out.api!.pickWater(source, 77 as SectionId); });
    act(() => out.api!.pickPoint({ lat: 49.002, lon: -122.2 }));
    expect([out.api!.water?.name, out.api!.water?.section]).toEqual(["Other Creek", 77]);
  });
});

describe("(T1700) an answer that comes after a later choice is dropped", () => {
  const slowFix = () => {
    let end!: () => void;
    const locate: Locate = { permission: async () => "prompt", here: () => new Promise((done) => { end = () => done({ lat: 49.1, lon: -122.3, accuracy: 20 }); }) };
    return { locate, end: () => act(async () => { end(); }) };
  };

  it("parking: the phone's place comes after a place was picked, and the picked one stays; with nothing chosen since, it lands", async () => {
    const f = slowFix();
    const out = mountHook({ locate: f.locate });
    act(() => { void out.api!.parkHere(); });
    act(() => out.api!.setParking(PARK));
    await f.end();
    expect(out.api!.parking).toEqual(PARK);
    act(() => { void out.api!.parkHere(); });
    await f.end();
    expect(out.api!.parking).toEqual({ lat: 49.1, lon: -122.3 });
  });

  it("the pin's map cancelled while the parking's location is on its way: the location still lands", async () => {
    const f = slowFix();
    const out = mountHook({ locate: f.locate });
    act(() => { void out.api!.parkHere(); });
    act(() => out.api!.setView({ kind: "pick", only: "point" }));
    act(() => out.api!.cancelPick());
    await f.end();
    expect(out.api!.parking).toEqual({ lat: 49.1, lon: -122.3 });
  });

  it("a long press opens on the water map: a water tapped there and cancelled is not kept", async () => {
    const source = { waterFor: async () => ({ item: "gnis:1", name: "Small Creek" }), water: async () => null } as unknown as WaterSource;
    const out = mountHook({ at: PARK });
    await act(async () => { await out.api!.pickWater(source, 1 as never); });
    expect(out.api!.water?.name).toBe("Small Creek");
    act(() => out.api!.cancelPick());
    expect([out.api!.view.kind, out.api!.water, out.api!.point]).toEqual(["steps", null, PARK]);
  });

  // MUTATION: back only closes the map -> the moved pin stays
  it("(T1813, owner 2026-12-23: \"The same as Cancel, the old place comes back\") the phone's Back on a map puts back what the map changed", () => {
    const out = mountHook({ at: PARK });
    act(() => out.api!.cancelPick());
    act(() => out.api!.setView({ kind: "pick", only: "point" }));
    act(() => out.api!.pickPoint({ lat: 49.3, lon: -122.3 }));
    act(() => out.api!.back());
    expect([out.api!.view.kind, out.api!.point]).toEqual(["steps", PARK]);
    act(() => out.api!.setView({ kind: "parking" }));
    act(() => out.api!.setParking({ lat: 49.3, lon: -122.3 }));
    act(() => out.api!.back());
    expect([out.api!.view.kind, out.api!.parking]).toEqual(["steps", null]);
  });

  // MUTATION: drop the tap's number -> "Small Creek"
  it("the water: two taps, the first read last, and the last tap's water stays; after Cancel no water lands", async () => {
    const ends = new Map<number, () => void>();
    const source = { waterFor: (s: number) => new Promise((done) => { ends.set(s, () => done({ item: `gnis:${s}`, name: s === 1 ? "Small Creek" : "Big River" })); }),
                     water: async () => null } as unknown as WaterSource;
    const out = mountHook();
    act(() => out.api!.setView({ kind: "pick", only: "both" }));
    act(() => { void out.api!.pickWater(source, 1 as never); void out.api!.pickWater(source, 2 as never); });
    await act(async () => { ends.get(2)!(); });
    await act(async () => { ends.get(1)!(); });
    expect(out.api!.water?.name).toBe("Big River");
    act(() => { void out.api!.pickWater(source, 1 as never); });
    act(() => out.api!.cancelPick());
    await act(async () => { ends.get(1)!(); });
    expect([out.api!.view.kind, out.api!.water]).toEqual(["steps", null]);
  });

  it("a save while a photo is on its way does not run: the visit would be saved without it", async () => {
    const onSaved = vi.fn();
    let picked!: () => void;
    const photos = { store: { add: async () => "photos/a-1.jpg", remove: async () => {}, uri: async () => null }, sources: ["library"],
                     pick: () => new Promise((done) => { picked = () => done([{ uri: "a" }]); }) } as never;
    const source = { gaugeForSection: async () => null, gaugeNow: async () => null, traceToGauge: async () => [], panelsFor: async () => new Map(),
                     lakeStationsFor: async () => new Map() } as unknown as WaterSource;
    const out = mountHook({ at: PARK, onSaved, photos, source });
    act(() => { void out.api!.cap.photos.add("library"); });
    await act(async () => { await out.api!.save(); });
    expect([onSaved.mock.calls.length, out.api!.cap.photos.busy]).toEqual([0, true]);
    await act(async () => { picked(); });
    await act(async () => { await out.api!.save(); });
    expect(onSaved.mock.calls.map((c) => (c[0] as { visits: { photos: string[] }[] }).visits[0]!.photos)).toEqual([["photos/a-1.jpg"]]);
  });
});

describe("(T1093) the add page's reads of where the phone is", () => {
  it("the distance read (granted, no last fix) never asks the system prompt; the At my location row does", async () => {
    const here = vi.fn<Locate["here"]>(async () => ({ lat: 49.1, lon: -122.3, accuracy: 20 }));
    const locate: Locate = { permission: async () => "granted", here };
    const out: { api?: AddSpotApi } = {};
    function P() {
      out.api = useAddSpot({ source: {} as WaterSource, at: null, visitOf: null, spots: [], locate, onSaved: () => {}, onVisitSaved: () => {}, onCancel: () => {}, onAllSpots: () => {} });
      return null;
    }
    render(<P />);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(here.mock.calls.map((c) => c[0]?.ask)).toEqual([undefined]);
    await act(async () => { await out.api!.atMine(); });
    expect(here.mock.calls.map((c) => c[0]?.ask)).toEqual([undefined, true]);
  });
});

describe("(T1731) an alert or a link tapped while a spot is being added", () => {
  const gate = (): NonNullable<Parameters<typeof useAddSpot>[0]["leaveGate"]> => ({ current: null });

  it("nothing typed: nothing is held", () => {
    const leaveGate = gate();
    mountHook({ leaveGate });
    expect(leaveGate.current).toBeNull();
  });

  // MUTATION: go on without asking -> the notes are gone; keep the tap after "Keep editing" -> the next Discard opens it
  it("notes typed: asked first; staying drops the tap, Discard goes to what was tapped and not to where the page came from", () => {
    const leaveGate = gate(), opened: string[] = [], onCancel = vi.fn();
    const out = mountHook({ leaveGate, onCancel });
    act(() => out.api!.setNotes("Two chinook at the bend"));
    let held: unknown;
    act(() => { held = leaveGate.current!(() => opened.push("alert")); });
    expect([held, out.api!.asking, opened]).toEqual([true, true, []]);
    act(() => out.api!.keepAdding());
    expect([out.api!.asking, out.api!.notes]).toEqual([false, "Two chinook at the bend"]);
    act(() => out.api!.discard());
    expect([opened, onCancel.mock.calls.length]).toEqual([[], 1]);
    act(() => { leaveGate.current!(() => opened.push("alert")); });
    act(() => out.api!.discard());
    expect([opened, onCancel.mock.calls.length]).toEqual([["alert"], 1]);
  });

  // MUTATION: open it as soon as the save answers -> it starts from the page being left, and an open that waits on a lookup is dropped
  it("tapped while the spot is being saved: opened from the saved spot's page, once that page is drawn", async () => {
    const leaveGate = gate(), from: string[] = [], out: { api?: AddSpotApi } = {};
    let saved!: () => void, page = "";
    const saving = new Promise<void>((done) => { saved = done; });
    function Add({ onSaved }: { onSaved: () => Promise<void> }) {
      out.api = useAddSpot({ source: {} as WaterSource, at: PARK, visitOf: null, spots: [], locate: null, onSaved, onVisitSaved: () => {}, onCancel: () => {}, onAllSpots: () => {}, leaveGate });
      return null;
    }
    function App() {
      const [now, setNow] = useState("add");
      page = now;
      return now === "add" ? <Add onSaved={async () => { await saving; setNow("saved spot"); }} /> : null;
    }
    render(<App />);
    act(() => out.api!.setAbout("Good bank"));
    act(() => { void out.api!.skipAnyway(); });
    act(() => { leaveGate.current!(() => from.push(page)); });
    await act(async () => { saved(); await saving; });
    expect([page, from]).toEqual(["saved spot", ["saved spot"]]);
  });

  it("on a map of the page: the map closes, so the question is seen", () => {
    const leaveGate = gate(), out = mountHook({ leaveGate });
    act(() => out.api!.setNotes("Two chinook at the bend"));
    act(() => out.api!.setView({ kind: "parking" }));
    act(() => { leaveGate.current!(() => {}); });
    expect([out.api!.view.kind, out.api!.asking]).toEqual(["steps", true]);
  });
});
