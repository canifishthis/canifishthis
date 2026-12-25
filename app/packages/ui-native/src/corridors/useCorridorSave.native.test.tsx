/**
 * (T1411, owner's pick A 2026-12-06: "I like A drag the rings") A PHONE'S SAVE WINDOW (`./useCorridorSave.native.tsx`,
 * imported by its own name: the tests run as the web). It opens on the whole river; a ring dragged (as the map hands it:
 * a [lon, lat] beside the river) snaps to the river and the words follow; a screen reader's step moves a ring a km; the
 * size is worked out for the stretch. The map's tile reader is a stub that hands a straight river back.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MapStretch } from "@app/map";
import { LIGHT } from "../theme";

// a straight river 20 km long running east along 49° N, its mouth at the west end
const KM = 0.01 / 0.7303;
const at = (km: number): [number, number] => [-123 + km * KM, 49];
// (T1531) what each read asked for, and a read that fails
const reads = vi.hoisted(() => ({ asked: [] as { sections: readonly number[]; box: readonly number[] }[], fail: false,
                                  lines: null as [number, number][][] | null }));
vi.mock("@app/map/corridors", () => ({
  corridorLines: async (_at: unknown, sections: readonly number[], box: readonly number[]) => {
    reads.asked.push({ sections, box });
    if (reads.fail) throw new Error("corridor: test read refused");
    return reads.lines ?? [Array.from({ length: 21 }, (_, k) => at(k))];
  },
}));
const reported = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@app/core", async (orig) => ({ ...(await orig<typeof import("@app/core")>()), reportFailure: (e: unknown) => { reported.list.push(e); } }));
vi.mock("../announce", () => ({ announce: vi.fn(), announceAppeared: vi.fn() }));
vi.mock("@app/map/corridor-picture", () => ({ CorridorPicture: () => null }));
vi.mock("expo-file-system", () => ({ Paths: { availableDiskSpace: 12_300_000_000, totalDiskSpace: 128_000_000_000 } }));
// the phone's store, a real one; its saver a spy (Download hands it the corridor)
const retried = vi.hoisted(() => ({ list: [] as string[] }));
const saved = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("./native/store", async () => {
  const { corridorStore } = await import("@app/core/corridors");
  // as the real saver: the corridor is in the store, downloading, as soon as it is asked to save
  const CORRIDORS = corridorStore();
  return { CORRIDORS, saver: () => ({ save: async (c: Corridor) => { saved.list.push(c); CORRIDORS.put({ ...c, state: "downloading", bytes: 0, progress: 0 }); },
                                     retry: async (id: string) => { retried.list.push(id); }, stop: async () => {} }) };
});
import { corridorFit, corridorOf, corridorPiece, riverLine, stretchLines } from "@app/core/corridor-save";
import type { Corridor } from "@app/core/corridors";
import { CORRIDORS } from "./native/store";
import { useCorridorSave } from "./useCorridorSave.native";
import { corridorSpaceVM } from "@app/core/corridor-download";
import { announce } from "../announce";
import { detailMinWidth } from "./detailMinWidth";
import { SpaceCard } from "./native/SpaceCard";
import { SPACE } from "../theme";
import type { CorridorWater } from "./useCorridorSave";

const water: CorridorWater = { item: "item-a", name: "River A", kind: "stream", sections: [1, 2], partSids: [[1, 2]],
                               box: [-123.01, 48.99, -122.7, 49.01], selected: [1, 2], partBox: [-123.01, 48.99, -122.7, 49.01],
                               mouth: at(-0.5), at: {} as never };

let map: MapStretch | null = null;
let frame: readonly number[] | null = null;
function Harness({ w = water }: { w?: CorridorWater }) {
  const s = useCorridorSave(w, LIGHT);
  map = s.stretch;
  frame = s.frame;
  return <>{s.rail}{s.panel}</>;
}
/** (T1502) the map button opens the satellite place, its main button the window */
const openWindow = () => {
  fireEvent.click(screen.getByTestId("satellite-home-rail"));
  fireEvent.click(screen.getByTestId("satellite-block-main"));
};
const text = (id: string) => screen.getByTestId(id).textContent;

afterEach(() => { cleanup(); map = null; frame = null; saved.list = []; CORRIDORS.set([]); reads.asked = []; reads.fail = false; reads.lines = null; retried.list = []; reported.list = []; vi.mocked(announce).mockClear(); });
const open = async () => {
  openWindow();
  await waitFor(() => expect(map).not.toBeNull());
};
const enabled = () => screen.getByTestId("corridor-save-download").getAttribute("aria-disabled") !== "true";

describe("(T1749) a lake", () => {
  it("Download saves the whole of it: the outline has no hole where the lake is wider than its shore's band", async () => {
    // a square lake about 7 km across
    reads.lines = [[[-123, 49], [-122.9, 49], [-122.9, 49.065], [-123, 49.065], [-123, 49]]];
    render(<Harness w={{ ...water, name: "Lake A", kind: "lake" }} />);
    openWindow();
    await waitFor(() => expect(text("corridor-stretch-range")).toBe("Whole lake"));
    await waitFor(() => expect(enabled()).toBe(true));
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    const c = saved.list[0] as Corridor;
    expect([c.noun, c.part, c.shape.length, c.shape[0]!.length]).toEqual(["lake", "whole", 1, 1]);
  });
});

describe("(T1856) a water whose pictures a saved neighbour already holds", () => {
  it("(T1958) it can be saved, at 0 MB; once it is saved itself, Download is grey and the window says why", async () => {
    reads.lines = [[[-123, 49], [-122.98, 49], [-122.98, 49.01], [-123, 49.01], [-123, 49]]];
    render(<Harness w={{ ...water, name: "Lake A", kind: "lake" }} />);
    openWindow();
    await waitFor(() => expect(enabled()).toBe(true));
    expect(screen.queryByTestId("corridor-save-held")).toBeNull();
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    CORRIDORS.set([{ ...(saved.list[0] as Corridor), state: "kept" }]);
    cleanup();
    render(<Harness w={{ ...water, item: "item-b", name: "Lake B", kind: "lake" }} />);
    openWindow();
    await waitFor(() => expect(text("corridor-save-held")).toBe("0 MB, uses pictures you already have"));
    expect(enabled()).toBe(true);
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    expect((saved.list.at(-1) as Corridor).item).toBe("item-b");
    cleanup();
    // saved twice over (one of them is what a new one replaces): the other holds the lake already
    CORRIDORS.set([{ ...(saved.list.at(-1) as Corridor), state: "kept" }, { ...(saved.list.at(-1) as Corridor), id: "again", state: "kept" }]);
    render(<Harness w={{ ...water, item: "item-b", name: "Lake B", kind: "lake" }} />);
    openWindow();
    await waitFor(() => expect(text("corridor-save-held")).toBe("It is already on this device."));
    expect(enabled()).toBe(false);
  });
});

describe("(T1411, pick A) the save window under the map", () => {
  it("opens on the whole river, its rings at the two ends, named for a screen reader", async () => {
    render(<Harness />);
    expect(map).toBeNull();
    openWindow();
    await waitFor(() => expect(text("corridor-stretch-range")).toBe("Whole river: 0 km to 20 km"));
    expect(text("corridor-stretch-length")).toBe("20 km of 20 km");
    expect([map!.labels, map!.values]).toEqual([["Start of the part", "End of the part"], ["0 km from the mouth", "20 km from the mouth"]]);
    expect(map!.draw.rings[0][0]).toBeCloseTo(at(0)[0], 4);
  });

  it("a ring dragged beside the river snaps to it: from x km to y km; the size is found for the stretch", async () => {
    render(<Harness />);
    openWindow();
    await waitFor(() => expect(map).not.toBeNull());
    // a finger far along is followed over a few moves (three steps each: never across a bend, review 5)
    act(() => map!.drag(0, [at(6.3)[0], 49.004]));
    act(() => map!.drag(0, [at(6.3)[0], 49.004]));
    act(() => map!.drag(1, [at(14.6)[0], 48.997]));
    act(() => map!.drag(1, [at(14.6)[0], 48.997]));
    expect([text("corridor-stretch-range"), text("corridor-stretch-length")]).toEqual(["From 6 km to 15 km", "9 km of 20 km"]);
    expect(map!.draw.outside).toHaveLength(2);
    await waitFor(() => expect(text("corridor-save-space")).toMatch(/^Used: [\d.]+ GBThis save: [\d.]+ MBFree after: [\d.]+ GBSatellite space after this save: \d+% used$/));
    // a screen reader's step: the start ring a km down the river
    act(() => map!.step(0, -1));
    expect(text("corridor-stretch-range")).toBe("From 5 km to 15 km");
  });

  it("(review 1) opened again, the rings start again on the whole river", async () => {
    render(<Harness />);
    await open();
    act(() => map!.drag(0, at(6)));
    expect(text("corridor-stretch-range")).toBe("From 6 km to 20 km");   // (T1579) the finger is followed in one move
    fireEvent.click(screen.getByTestId("corridor-save-cancel"));
    await open();
    expect(text("corridor-stretch-range")).toBe("Whole river: 0 km to 20 km");
  });

  it("(review 7, T1580) Download saves the stretch on screen: its outline, km and part are the river cut there, even pressed before its size is found", async () => {
    render(<Harness />);
    await open();
    await waitFor(() => expect(enabled()).toBe(true));
    act(() => map!.drag(0, at(3)));
    act(() => map!.drag(1, at(17)));
    expect(text("corridor-stretch-range")).toBe("From 3 km to 17 km");
    // (T1580, owner 2026-12-14: "disabled even when it is okay") the rings just moved: Download stays on while the size is found again
    expect(enabled()).toBe(true);
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    await waitFor(() => expect(saved.list).toHaveLength(1));
    const c = saved.list[0] as Corridor;
    const river = riverLine([Array.from({ length: 21 }, (_, k) => at(k))], water.mouth)!;
    const piece = corridorPiece(stretchLines(river, [3, 17]))!;
    expect([c.shape, c.box, c.km, c.part, c.stretch, c.replaces]).toEqual([piece.shape, piece.box, 14, "middle",
      { from: 3, to: 17, total: expect.closeTo(20, 2) }, null]);
  });

  it("(T1579) while a finger holds a ring the size and the pictures stay as they were; they change once it lets go", async () => {
    render(<Harness />);
    await open();
    await waitFor(() => expect(text("corridor-save-space")).toMatch(/This save: /));
    const whole = text("corridor-save-space");
    const pictures = () => screen.queryAllByTestId(/^corridor-picture-/).map((n) => n.getAttribute("data-testid")).join();
    const shown = pictures();
    act(() => map!.hold!(true));
    act(() => map!.drag(0, at(3)));
    act(() => map!.drag(0, at(6)));
    expect(text("corridor-stretch-range")).toBe("From 6 km to 20 km");   // the ring and its words follow the finger
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });   // past the rest the size waits for (250 ms)
    expect([text("corridor-save-space"), pictures(), enabled()]).toEqual([whole, shown, true]);
    act(() => map!.hold!(false));
    await waitFor(() => expect(text("corridor-save-space")).not.toBe(whole));
  });

  it("(owner 2026-12-06) once a part is saved, the card says it and opens the rings on it again; the new part replaces it", async () => {
    const river = riverLine([Array.from({ length: 21 }, (_, k) => at(k))], water.mouth)!;
    const piece = corridorPiece(stretchLines(river, [4, 12]))!;
    CORRIDORS.set([{ id: "old", item: water.item, name: water.name, noun: "river", detail: "closeup", part: "middle", km: 8,
                     state: "kept", bytes: 1, of: 1, progress: 1, shape: piece.shape, box: piece.box,
                     stretch: { from: 4, to: 12, total: river.km } }]);
    render(<Harness />);
    fireEvent.click(screen.getByTestId("satellite-home-rail"));
    expect(text("satellite-block-line")).toBe("Saved: From 4 km to 12 km");
    fireEvent.click(screen.getByText("Save another part"));
    await waitFor(() => expect(map).not.toBeNull());
    expect([text("corridor-stretch-range"), text("corridor-save-replaces")])
      .toEqual(["From 4 km to 12 km", "When the new part is saved, the old part is removed."]);
    expect(screen.getByTestId("option-closeup").getAttribute("aria-checked")).toBe("true");
    act(() => map!.drag(1, at(14)));
    await waitFor(() => expect(enabled()).toBe(true));
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    await waitFor(() => expect(saved.list).toHaveLength(1));
    expect(saved.list[0]).toMatchObject({ replaces: "old", detail: "closeup", stretch: { from: 4, to: 14 } });
  });

  it("(review) each detail's name is whole at the largest text: the two fit side by side on a 320 px screen", () => {
    expect(2 * Math.max(detailMinWidth("Standard"), detailMinWidth("Close-up")) + SPACE.s2 + 2 * SPACE.s3).toBeLessThanOrEqual(320);
  });

  it("(T1531) a water of one part: the window reads and frames the whole water, as before", async () => {
    render(<Harness />);
    await open();
    expect([reads.asked.map((r) => r.sections), frame]).toEqual([[[1, 2]], water.box]);
  });

  it("(T1549) Download keeps the window: it shows the download, then Done closes it; a download in it goes on when the window is closed", async () => {
    render(<Harness />);
    await open();
    await waitFor(() => expect(enabled()).toBe(true));
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    await waitFor(() => expect(saved.list).toHaveLength(1));
    const c = saved.list[0] as Corridor;
    // the saver's store (not mocked here) is fed by hand: 42% of the estimate
    act(() => CORRIDORS.put({ ...c, state: "downloading", bytes: Math.round((c.of ?? 0) * 0.42), progress: 0.42 }));
    expect(text("corridor-dl-line")).toMatch(/^42% · [\d.]+ of [\d.]+ MB$/);
    expect(screen.queryByTestId("corridor-save-download")).toBeNull();
    expect(screen.getByTestId("corridor-save")).toBeTruthy();
    act(() => CORRIDORS.put({ ...c, state: "waiting-wifi", progress: 0.42 }));
    expect(text("corridor-dl-note")).toBe("It goes on when you are on Wi-Fi again.");
    act(() => CORRIDORS.put({ ...c, state: "kept", bytes: c.of, progress: 1 }));
    expect(text("corridor-dl-note")).toBe("You can use it with no internet.");
    expect(text("corridor-dl-close")).toBe("Done");
    fireEvent.click(screen.getByTestId("corridor-dl-close"));
    expect(screen.queryByTestId("corridor-save")).toBeNull();
  });

  it("(T1549, W46) a failed download says why in plain words; Close leaves", async () => {
    render(<Harness />);
    await open();
    await waitFor(() => expect(enabled()).toBe(true));
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    await waitFor(() => expect(saved.list).toHaveLength(1));
    act(() => CORRIDORS.put({ ...(saved.list[0] as Corridor), state: "failed", failure: "TileRegionError DISK_FULL" }));
    expect([text("corridor-dl-note"), text("corridor-dl-close")]).toEqual(["The phone is full. Free some space, then try again.", "Close"]);
    fireEvent.click(screen.getByTestId("corridor-dl-close"));
    expect(screen.queryByTestId("corridor-save")).toBeNull();
  });

  it("(T1997) the phone says aloud, once, that a download stopped or is done; never its progress or a wait", async () => {
    render(<Harness />);
    await open();
    await waitFor(() => expect(enabled()).toBe(true));
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    await waitFor(() => expect(saved.list).toHaveLength(1));
    const c = saved.list[0] as Corridor;
    act(() => CORRIDORS.put({ ...c, state: "downloading", bytes: 5, progress: 0.42 }));
    act(() => CORRIDORS.put({ ...c, state: "waiting-wifi", progress: 0.42 }));
    expect(announce).not.toHaveBeenCalled();
    act(() => CORRIDORS.put({ ...c, state: "failed", failure: "offline" }));
    act(() => CORRIDORS.put({ ...c, state: "failed", failure: "offline" }));
    expect(vi.mocked(announce).mock.calls).toEqual([["The download stopped. The connection stopped. Check it, then try again."]]);
    act(() => CORRIDORS.put({ ...c, state: "downloading", bytes: 5, progress: 0.5 }));
    act(() => CORRIDORS.put({ ...c, state: "kept", bytes: c.of, progress: 1 }));
    expect(vi.mocked(announce).mock.calls.slice(1)).toEqual([[`${text("corridor-dl")!.match(/^.*? is saved/)![0]}. You can use it with no internet.`]]);
  });

  it("(T1997) a failed area tried again on the satellite card is said when it ends, not when it is only shown", async () => {
    const c: Corridor = { ...corridorOf(corridorPiece([[at(0), at(5)]])!, { id: "a1", item: "item-a", name: "River A", kind: "stream", detail: "standard", part: "whole" } as never),
                          state: "failed", failure: "offline" } as Corridor;
    CORRIDORS.set([c]);
    render(<Harness />);
    fireEvent.click(screen.getByTestId("satellite-home-rail"));
    fireEvent.click(screen.getByTestId("satellite-block-main"));
    await waitFor(() => expect(retried.list).toEqual(["a1"]));
    expect(announce).not.toHaveBeenCalled();
    act(() => CORRIDORS.put({ ...c, state: "downloading", bytes: 5, progress: 0.5, failure: null } as Corridor));
    act(() => CORRIDORS.put({ ...c, state: "failed", failure: "offline" } as Corridor));
    expect(vi.mocked(announce).mock.calls).toEqual([["The download stopped. The connection stopped. Check it, then try again."]]);
  });

  it("(T1997) a save that does not fit says so as the app's error line", () => {
    const fit = corridorFit({ held: [], adding: null, bytes: 43_000_000, free: 1_000_000 });
    render(<SpaceCard vm={corridorSpaceVM({ total: null, free: null, held: [], adding: null })} fit={fit} palette={LIGHT} />);
    expect(screen.getByRole("alert").textContent).toBe("It does not fit: free some space on this phone.");
  });

  it("(T1696) Try again on a failed save goes on with that same area: no window, no new one", async () => {
    render(<Harness />);
    await open();
    await waitFor(() => expect(enabled()).toBe(true));
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    await waitFor(() => expect(saved.list).toHaveLength(1));
    const c = saved.list[0] as Corridor;
    act(() => CORRIDORS.put({ ...c, state: "failed", failure: "network" }));
    fireEvent.click(screen.getByText("Close"));
    fireEvent.click(screen.getByTestId("satellite-home-rail"));
    expect(text("satellite-block-main")).toBe("Try again");
    fireEvent.click(screen.getByTestId("satellite-block-main"));
    expect([retried.list, saved.list.length, map]).toEqual([[c.id], 1, null]);
  });

  it("Cancel closes it: no stretch on the map", async () => {
    render(<Harness />);
    openWindow();
    await waitFor(() => expect(map).not.toBeNull());
    fireEvent.click(screen.getByTestId("corridor-save-cancel"));
    expect([map, screen.queryByTestId("corridor-save")]).toEqual([null, null]);
  });
});

/**
 * (T1531, owner 2026-12-11 on build 53: the Fraser at Lillooet framed the upper Fraser at 50 km, the pictures stayed grey,
 * Download stayed off) A WATER OF SEVERAL PARTS: the window works on the part open on the Map tab. It reads only that part's
 * sections in that part's box, frames that box, and says the rings' km from the part's own lower end.
 */
describe("(T1531) a long river of several parts: the window is on the open part", () => {
  // three parts; the middle one (sections 5 and 6) is open; the whole water's box is far wider than the part's
  const partBox: [number, number, number, number] = [-123.01, 48.99, -122.7, 49.01];
  const long: CorridorWater = { ...water, item: "item-f", name: "Fraser River", sections: [5, 6, 1, 2, 9],
                                partSids: [[1, 2], [5, 6], [9]], box: [-125, 48, -118, 54], selected: [6, 5], partBox };

  it("reads the open part alone, frames its box, and says its km from the part's end", async () => {
    render(<Harness w={long} />);
    await open();
    expect([reads.asked[0], frame]).toEqual([{ sections: [5, 6], box: partBox }, partBox]);
    await waitFor(() => expect(text("corridor-stretch-range")).toBe("This part: 0 km to 20 km"));
    expect(map!.values).toEqual(["0 km", "20 km"]);
  });

  it("finds the mouth end in the lowest part's own box, never by a read over the whole water's box", async () => {
    // (run 6 on the phone, the Fraser: "25 of 34 sections were not in the atlas tiles read" — the lowest part read over
    // the whole river's box, at a zoom its small sections are not in)
    const lowBox: [number, number, number, number] = [-123.2, 49.1, -123.0, 49.2];
    render(<Harness w={{ ...long, mouth: null, lowBox }} />);
    await open();
    await waitFor(() => expect(text("corridor-stretch-range")).toBe("This part: 0 km to 20 km"));
    expect(reads.asked).toEqual([{ sections: [5, 6], box: partBox }]);
  });

  it("(review) the LOWEST part open with no mouth placed: its km run away from the next part up", async () => {
    // the river runs west (at(0)) to east (at(20)); the next part up lies east, so 0 km is the west end, and the other way
    const lowestOpen = { ...long, mouth: null, selected: [2, 1], partBox: water.box, lowBox: water.box };
    for (const [upLon, zeroAt] of [[-122.5, at(0)], [-123.5, at(20)]] as const) {
      const r = render(<Harness w={{ ...lowestOpen, upBox: [upLon - 0.01, 48.99, upLon + 0.01, 49.01] }} />);
      await open();
      await waitFor(() => expect(text("corridor-stretch-range")).toBe("This part: 0 km to 20 km"));
      expect(map!.draw.rings[0][0]).toBeCloseTo(zeroAt[0], 4);
      r.unmount(); map = null;
    }
  });

  it("with no lowest part's box, reads the lowest part in the whole box as before", async () => {
    render(<Harness w={{ ...long, mouth: null }} />);
    await open();
    await waitFor(() => expect(reads.asked).toHaveLength(2));
    expect(reads.asked[1]).toEqual({ sections: [1, 2], box: long.box });
  });

  it("its pictures and Download come once the part is read; a saved part names its scope", async () => {
    render(<Harness w={long} />);
    await open();
    await waitFor(() => expect(enabled()).toBe(true));
    expect(screen.queryByTestId("corridor-picture-standard-wait")).toBeNull();
    act(() => map!.drag(0, at(3)));
    await waitFor(() => expect(enabled()).toBe(true));
    fireEvent.click(screen.getByTestId("corridor-save-download"));
    await waitFor(() => expect(saved.list).toHaveLength(1));
    expect(saved.list[0]).toMatchObject({ part: "middle", km: 17, stretch: { from: 3, to: expect.closeTo(20, 2), of: "part:5.6" } });
  });

  it("(W46) a read that fails says so in each picture's place, and is reported; Download stays off", async () => {
    reads.fail = true;
    render(<Harness w={long} />);
    openWindow();
    const why = "The app could not read this water from the map. This is an error in the app.";
    await waitFor(() => expect(text("corridor-picture-standard-wait")).toBe(why));
    expect([text("corridor-picture-closeup-wait"), enabled(), reported.list.length]).toEqual([why, false, 1]);
  });

  it("(T1696) a read that failed is not kept: opened again, the water is read again and can be saved", async () => {
    reads.fail = true;
    render(<Harness w={long} />);
    openWindow();
    await waitFor(() => expect(text("corridor-picture-standard-wait")).toBe("The app could not read this water from the map. This is an error in the app."));
    expect(enabled()).toBe(false);
    fireEvent.click(screen.getByTestId("corridor-save-cancel"));
    reads.fail = false;
    openWindow();
    await waitFor(() => expect(enabled()).toBe(true));
  });

  it("while the part is read, each picture's place says the river is being found", () => {
    render(<Harness w={long} />);
    openWindow();
    expect(text("corridor-picture-standard-wait")).toBe("Finding the river on the map…");
  });
});
