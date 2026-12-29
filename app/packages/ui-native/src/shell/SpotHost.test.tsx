/**
 * (T1317) THE SPOT HOST: the spot's page and, over it, a visit's page. Mounted with the real edit hook and a back-layer registry,
 * so what is pressed is what a reader presses and the system back is the registry's top layer.
 *   - a card opens the visit's page; the SYSTEM BACK returns to the spot page (a layer, not a route);
 *   - Report a problem hands the host's report the spot's id and NO PLACE; Move to folder moves; "Add a visit" is the add flow's;
 *   - "Use my location" on the parking refused: the line, and the way to Settings (T723 G6).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BackLayerContext, type BackLayers } from "@app/ui";
import { useState } from "react";
import { openRegsFixture } from "@app/data/release/node";
import type { Folder, FolderStore, Spot, Visit } from "@app/data/spots";
import { diagnosticRows, environmentError, setFailureSink, MENU_WORDS, MY_LOCATION, reportPayload, SPOT_REACH_KM, SPOT_WORDS, type ReportWhere } from "@app/core";
import { LIGHT } from "../theme";
import { SpotHost } from "./SpotHost";
import { useSpotEdit } from "./useSpotEdit";

const rereadVisit = vi.hoisted(() => vi.fn());
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), rereadVisit }));
afterEach(() => { cleanup(); rereadVisit.mockReset(); });

const visit = (n: number): Visit => {
  const at = Date.UTC(2026, 10, 1 + n, 15);
  return { id: `v${n}`, visitedAt: at, createdAt: at, notes: `note ${n}`, photos: [], reading: null, weather: null, trace: null, panel: null,
           rating: null, clarity: null };
};
const SPOT: Spot = { id: "spot_ab12", createdAt: 1, updatedAt: 1, lat: 49.0974, lon: -121.9675, item: null, waterName: "Vedder River",
                     title: "Crossing tailout", about: "Park at the pull-out.", folder: null, visits: [visit(1), visit(2)] };

function mount(over: Partial<React.ComponentProps<typeof SpotHost>> = {}) {
  const stack: (() => void)[] = [];
  const layers: BackLayers = { register: (close) => { stack.push(close); return () => { const i = stack.indexOf(close); if (i >= 0) stack.splice(i, 1); }; },
                               back: () => { stack.at(-1)?.(); return stack.length > 0; } };
  const nav = { route: { mode: "browse", tab: "spots" }, tab: "spots", back: vi.fn(), toTab: vi.fn(), opener: { cancel: vi.fn() } } as never;
  const onSaveSpot = vi.fn(async (_s: Spot) => {});
  const gate: { ask?: (go: () => void) => boolean } = {};
  function Harness() {
    const spotEdit = useSpotEdit(over.photos, SPOT.id);
    gate.ask = (go) => spotEdit.leaveGate.current?.(go) ?? false;
    return (
      <BackLayerContext.Provider value={layers}>
        <SpotHost viewing={SPOT} spotEdit={spotEdit} nav={nav} palette={LIGHT} camera={{ current: { lat: 0, lon: 0, zoom: 1 } }} like={null}
                  dayFlow={{ view: null, onAsk: null }} onSaveSpot={onSaveSpot} show={() => {}} theme="light" {...over} />
      </BackLayerContext.Provider>);
  }
  render(<Harness />);
  /** an alert or a link tapped while the spot is open, as the Shell asks: true when its open is held */
  const tapped = (go: () => void) => { let held = false; act(() => { held = gate.ask!(go); }); return held; };
  return { tapped, systemBack: () => act(() => { stack.at(-1)?.(); }), onSaveSpot, nav: nav as unknown as { back: ReturnType<typeof vi.fn> } };
}

describe("(T1709) an alert or a link tapped over a spot", () => {
  const typed = async (over: Partial<React.ComponentProps<typeof SpotHost>> = {}) => {
    const m = mount(over);
    fireEvent.click(screen.getByLabelText("Edit spot"));
    fireEvent.change(name()!, { target: { value: "Half typed" } });
    return m;
  };
  const question = () => screen.queryByText("You have unsaved changes.") !== null;
  const name = () => screen.queryByLabelText(SPOT_WORDS.name) as HTMLInputElement | null;

  it("nothing unsaved: it opens at once, nothing asked", () => {
    const { tapped } = mount();
    expect([tapped(() => {}), question()]).toEqual([false, false]);
    fireEvent.click(screen.getByLabelText("Edit spot"));
    expect([tapped(() => {}), question()]).toEqual([false, false]);
  });

  it("an unsaved edit: asked first; Keep editing drops the tap, Discard opens it", async () => {
    const go = vi.fn(), { tapped } = await typed();
    expect([tapped(go), question()]).toEqual([true, true]);
    fireEvent.click(screen.getByText("Keep editing"));
    expect([go.mock.calls.length, question(), name()!.value]).toEqual([0, false, "Half typed"]);
    expect(tapped(go)).toBe(true);
    fireEvent.click(screen.getByText("Discard"));
    expect([go.mock.calls.length, name()]).toEqual([1, null]);
  });
});

describe("<SpotHost> the spot's page and a visit's page", () => {
  it("opens a visit's page from its card, and the SYSTEM BACK returns to the spot's page", () => {
    const { systemBack } = mount();
    expect(screen.getByTestId("spot-title").textContent).toBe("Crossing tailout");
    fireEvent.click(screen.getByTestId("visit-card-v1"));
    expect(screen.getByTestId("visit-subtitle").textContent).toBe("Vedder River · visit 1 of 2");
    expect(screen.queryByTestId("spot-title")).toBeNull();
    // the ‹ of the visit's page is the spot's name
    expect(screen.getByRole("button", { name: "Back" }).textContent).toBe("Crossing tailout");
    systemBack();
    expect(screen.getByTestId("spot-title").textContent).toBe("Crossing tailout");
    expect(screen.queryByTestId("visit-subtitle")).toBeNull();
  });

  it("the visit page's own ‹ returns to the spot's page too", () => {
    mount();
    fireEvent.click(screen.getByTestId("visit-card-v2"));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByTestId("spot-title")).toBeTruthy();
  });

  it("Report a problem hands the form the spot's ID and no place: no coordinate, no name, no map row", () => {
    const onReport = vi.fn<(w: ReportWhere) => void>();
    mount({ onReport });
    fireEvent.click(screen.getByTestId("page-more"));
    fireEvent.click(screen.getByTestId("menu-report"));
    expect(onReport).toHaveBeenCalledTimes(1);
    const where = onReport.mock.calls[0]![0];
    // what the form would list and send, with the browse map looking at the spot (its centre IS the spot's place)
    const d = { appBuild: "0.11.0", platform: "android 15", release: "r", tiles: "t", where, install: "abcdef0123456789", errors: [],
                map: { layer: "regulations", horizon: 0 as const, zoom: 14, lat: SPOT.lat, lon: SPOT.lon } };
    const said = JSON.stringify([where, diagnosticRows(d)]);
    const sent = JSON.stringify(reportPayload({ id: "r1", created: "2026-11-30T00:00:00Z", reason: "bug", what: "x", email: "", diagnostics: d, on: {} }));
    for (const text of [said, sent]) {
      expect(text).toContain(SPOT.id);
      expect(text).not.toMatch(/49\.09|121\.96|Crossing tailout|Vedder/);
    }
    expect(diagnosticRows(d).some((r) => r.k === "map")).toBe(false);
    expect(MENU_WORDS.report.where.spotId(SPOT.id)).toBe(`Spot ${SPOT.id}`);
  });

  it("no Report row where the shell gave no report", () => {
    mount({ onReport: undefined });
    expect(screen.queryByTestId("page-more")).toBeNull();
  });

  it("(T2098) Rules opens the spot's water at the part nearest to the spot; none for a spot with no water kept, or with no release", async () => {
    let done = () => {};
    const spotRules = vi.fn(() => new Promise<boolean>((ok) => { done = () => ok(true); }));
    const nav = { route: { mode: "browse", tab: "spots" }, tab: "spots", back: vi.fn(), toTab: vi.fn(), opener: { spotRules } } as never;
    const loader = { manifest: null, db: () => Promise.reject(environmentError(new Error("offline"))) } as never;
    mount({ nav, loader, viewing: { ...SPOT, item: "gnis:3062" as never } });
    fireEvent.click(screen.getByLabelText("Rules, Vedder River"));
    expect(spotRules).toHaveBeenCalledWith("gnis:3062", { at: { lat: SPOT.lat, lon: SPOT.lon }, km: SPOT_REACH_KM });
    expect(screen.getByTestId("spot-rules").getAttribute("aria-busy")).toBe("true");
    await act(async () => { done(); });
    expect(screen.getByTestId("spot-rules").getAttribute("aria-busy")).toBeNull();
    cleanup();
    mount({ nav, loader });
    expect(screen.queryByTestId("spot-rules")).toBeNull();
    cleanup();
    mount({ nav, viewing: { ...SPOT, item: "gnis:3062" as never } });
    expect(screen.queryByTestId("spot-rules")).toBeNull();
  });

  it("(T2098) no Rules button for a spot on water beyond the border: nothing opens there (the Kootenay in Montana)", async () => {
    mount({ loader: openRegsFixture() as never, viewing: { ...SPOT, item: "gnis:14097" as never, lat: 48.4, lon: -115.5 } });
    expect(screen.getByTestId("spot-rules")).toBeTruthy();   // not known yet
    // 5000: how long the test waits, in ms
    await waitFor(() => expect(screen.queryByTestId("spot-rules")).toBeNull(), { timeout: 5000 });
  });

  it("Add a visit enters the add flow with the spot's id; there is no inline add", () => {
    const onAddVisit = vi.fn();
    mount({ onAddVisit });
    fireEvent.click(screen.getByTestId("visit-add"));
    expect(onAddVisit).toHaveBeenCalledWith("spot_ab12");
    expect(screen.queryByText("When was this visit?")).toBeNull();
  });

  it("Move to folder saves the spot into the picked folder, and the page names it", async () => {
    const folders: Folder[] = [{ id: "f1", name: "Steelhead" }];
    const store: FolderStore = { load: () => folders, save: () => {} };
    const { onSaveSpot } = mount({ folders: store });
    fireEvent.click(screen.getByTestId("page-more"));
    fireEvent.click(screen.getByTestId("menu-move"));
    await act(async () => { fireEvent.click(screen.getByTestId("folder-pick-f1")); });
    expect(onSaveSpot.mock.calls[0]![0].folder).toBe("f1");
  });

  it("an unreadable folders file is shown and reported, and offers no Move", () => {
    const store: FolderStore = { load: () => { throw new Error("unreadable"); }, save: () => {} };
    mount({ folders: store });
    expect(screen.getByText("The folders could not be read, so this spot was not moved.")).toBeTruthy();
    expect(screen.queryByTestId("page-more")).toBeNull();
  });

  it("parking 'Use my location' refused: says so and offers the way to Settings (T723 G6), setting nothing", async () => {
    const locate = { here: vi.fn(async () => { throw environmentError(new Error("location permission refused")); }) } as never;
    mount({ locate });
    fireEvent.click(screen.getByLabelText("Edit spot"));
    await act(async () => { fireEvent.click(screen.getByText("Use my location")); });
    expect(screen.getByText(MY_LOCATION.denied)).toBeTruthy();
    expect(screen.getByTestId("spot-parking").textContent).toContain("No parking added.");
  });
});

/* ---- (T1317 review) the visit's edit, saved, left, and the day changed ---- */
const rich = (n: number, over: Partial<Visit> = {}): Visit => ({
  ...visit(n), rating: 2, clarity: 4, photos: [`photos/v${n}-1.jpg`, `photos/v${n}-2.jpg`],
  reading: { station: "S", discharge: 42, level: null, percentile: 0.2, at: new Date(Date.UTC(2026, 10, 1 + n, 15)).toISOString() },
  weather: { tempC: 6, windKph: 8, windDir: null, rain3h: null, pressureHpa: 1012, code: 3, window: null,
             at: `2026-11-0${1 + n}T08:00` }, ...over });
const RICH: Spot = { ...SPOT, visits: [rich(1), rich(2)] };

function mountState(over: Partial<React.ComponentProps<typeof SpotHost>> = {}, save?: (s: Spot) => Promise<void>) {
  const stack: (() => void)[] = [];
  const layers: BackLayers = { register: (close) => { stack.push(close); return () => { const i = stack.indexOf(close); if (i >= 0) stack.splice(i, 1); }; },
                               back: () => { stack.at(-1)?.(); return stack.length > 0; } };
  const toTab = vi.fn();
  const nav = { route: { mode: "browse", tab: "spots" }, tab: "spots", back: vi.fn(), toTab, opener: { cancel: vi.fn() } } as never;
  const saved: Spot[] = [];
  const held: { spot: Spot } = { spot: over.viewing ?? RICH };   // what the store holds: a patch changes this, never a copy
  function Harness() {
    const [spot, setSpot] = useState<Spot>(held.spot);
    const spotEdit = useSpotEdit(over.photos, RICH.id);
    return (
      <BackLayerContext.Provider value={layers}>
        <SpotHost viewing={spot} spotEdit={spotEdit} nav={nav} palette={LIGHT} camera={{ current: { lat: 0, lon: 0, zoom: 1 } }} like={null}
                  dayFlow={{ view: null, onAsk: null }} show={() => {}} theme="light"
                  onSaveSpot={async (s) => { await save?.(s); saved.push(s); held.spot = s; setSpot(s); }}
                  onPatchSpot={async (_id, change) => { const s = change(held.spot); await save?.(s); saved.push(s); held.spot = s; setSpot(s); }} {...over} />
      </BackLayerContext.Provider>);
  }
  render(<Harness />);
  return { saved, toTab, held };
}
const openEditAgain = () => fireEvent.click(screen.getByLabelText("Edit visit"));
const openEdit = () => { fireEvent.click(screen.getByTestId("visit-card-v2")); fireEvent.click(screen.getByLabelText("Edit visit")); };

describe("<SpotHost> a visit's edit (T1317 review)", () => {
  it("Save writes the DRAFT's notes, stars, clarity and photos to that visit alone: the other visit and the frozen record are untouched", async () => {
    const { saved } = mountState();
    openEdit();
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Two fish" } });
    fireEvent.click(screen.getByTestId("visit-stars-5"));
    fireEvent.click(screen.getByTestId("visit-drops-1"));
    fireEvent.click(screen.getByLabelText(/Remove photo 1\b/i));
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(saved).toHaveLength(1);
    const [v1, v2] = [saved[0]!.visits.find((v) => v.id === "v1")!, saved[0]!.visits.find((v) => v.id === "v2")!];
    expect(v1).toEqual(RICH.visits[0]);
    expect([v2.notes, v2.rating, v2.clarity, v2.photos]).toEqual(["Two fish", 5, 1, ["photos/v2-2.jpg"]]);
    expect([v2.reading, v2.weather, v2.visitedAt, v2.id]).toEqual([RICH.visits[1]!.reading, RICH.visits[1]!.weather, RICH.visits[1]!.visitedAt, "v2"]);
    expect(screen.getByTestId("visit-title")).toBeTruthy();   // saved: the edit is over, the page stays
  });

  it("Cancel with a change asks first (notes, and a removed photo alone); with none it just leaves", () => {
    mountState();
    openEdit();
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.queryByLabelText("Unsaved changes")).toBeNull();
    openEditAgain();
    fireEvent.click(screen.getByLabelText(/Remove photo 2\b/i));
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getByLabelText("Unsaved changes")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Unsaved changes").querySelector("button[aria-label='Discard']")!);
    openEditAgain();
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "x" } });
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getByLabelText("Unsaved changes")).toBeTruthy();
  });

  it("a tab pressed with an unsaved edit asks before it leaves; Discard then goes", () => {
    const { toTab } = mountState();
    openEdit();
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "x" } });
    fireEvent.click(screen.getByLabelText("Conditions"));
    expect(toTab).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Unsaved changes").querySelector("button[aria-label='Discard']")!);
    expect(toTab).toHaveBeenCalledWith("conditions");
  });

  it("a day moved earlier is READ AGAIN for the new day and saved with that record; the visit keeps its notes and ratings", async () => {
    const reread = { ...RICH, visits: [RICH.visits[0]!, { ...RICH.visits[1]!, visitedAt: RICH.visits[1]!.visitedAt - 86_400_000, weather: null }] };
    rereadVisit.mockResolvedValue({ spot: reread, ok: true });
    const { saved } = mountState({ visitSources: { source: {} as never } });
    openEdit();
    fireEvent.click(screen.getByTestId("visit-day-earlier"));
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(rereadVisit).toHaveBeenCalledTimes(1);
    expect(rereadVisit.mock.calls[0]![2]).toBe(RICH.visits[1]!.visitedAt - 86_400_000);
    expect(saved[0]!.visits).toEqual(reread.visits);
  });

  it("a day moved and the read FAILS: the old record is kept, the failure reported, and the page says its readings are of the old day and hides the hours, tiles and band", async () => {
    rereadVisit.mockRejectedValue(new Error("offline"));
    const { saved } = mountState({ visitSources: { source: {} as never } });
    openEdit();
    fireEvent.click(screen.getByTestId("visit-day-earlier"));
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    const v2 = saved[0]!.visits.find((v) => v.id === "v2")!;
    expect([v2.visitedAt, v2.reading, v2.weather]).toEqual([RICH.visits[1]!.visitedAt - 86_400_000, RICH.visits[1]!.reading, RICH.visits[1]!.weather]);
    expect(screen.getByTestId("visit-stale").textContent).toContain("not for this visit's day");
    expect(screen.queryByTestId("visit-summary")).toBeNull();
    expect(screen.queryByTestId("legend-ramp")).toBeNull();
    expect(screen.queryByTestId("visit-cell-flow-at")).toBeNull();
  });

  // the visit v2 moved to the day before with its readings still of the old day: the page offers "Read the day again"
  const DAY = 86_400_000;
  const MOVED: Spot = { ...RICH, visits: [RICH.visits[0]!, { ...RICH.visits[1]!, visitedAt: RICH.visits[1]!.visitedAt - DAY }] };
  const NEW_SKY = { ...RICH.visits[1]!.weather!, tempC: 11, at: "2026-11-02T08:00" };
  /** the read begins from the spot as it was handed, and ends when `end` is called */
  const slowRead = () => {
    let end!: (ok?: boolean) => void;
    rereadVisit.mockImplementation((spot: Spot, id: string) => new Promise((done) => {
      end = (ok = true) => done({ ok, spot: { ...spot, visits: spot.visits.map((v) => (v.id === id && ok ? { ...v, weather: NEW_SKY, reading: null } : v)) } });
    }));
    return { end: (ok?: boolean) => act(async () => { end(ok); }) };
  };
  const pressReadAgain = async () => { await act(async () => { fireEvent.click(screen.getByText("Read the day again")); }); };

  // MUTATION: save the read's whole spot (as before T1658) -> the notes and the photo saved meanwhile are gone
  it("(T1658) \"Read the day again\": notes and photos saved while it reads stay, and the day's new readings go in", async () => {
    const read = slowRead();
    const { held } = mountState({ viewing: MOVED, visitSources: { source: {} as never } });
    fireEvent.click(screen.getByTestId("visit-card-v2"));
    await pressReadAgain();
    expect(screen.getByRole("button", { name: "Read the day again" }).getAttribute("aria-busy")).toBe("true");
    held.spot = { ...held.spot, about: "New gate", visits: held.spot.visits.map((v) => (v.id === "v2" ? { ...v, notes: "Two fish", photos: [...v.photos, "photos/v2-3.jpg"] } : v)) };
    await read.end();
    const v2 = held.spot.visits.find((v) => v.id === "v2")!;
    expect([held.spot.about, v2.notes, v2.photos, v2.weather, v2.reading, v2.visitedAt])
      .toEqual(["New gate", "Two fish", ["photos/v2-1.jpg", "photos/v2-2.jpg", "photos/v2-3.jpg"], NEW_SKY, null, MOVED.visits[1]!.visitedAt]);
  });

  // MUTATION: save the whole spot the read began with (as before T1658) -> visit 1's new notes and photo are gone, its file deleted
  it("(T1658) Save with the day moved: another visit's notes and photo saved while it reads stay", async () => {
    const read = slowRead();
    const { held } = mountState({ visitSources: { source: {} as never } });
    openEdit();
    fireEvent.click(screen.getByTestId("visit-day-earlier"));
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    held.spot = { ...held.spot, about: "New gate", visits: held.spot.visits.map((v) => (v.id === "v1" ? { ...v, notes: "NEW NOTES", photos: ["photos/v1-1-s.jpg"] } : v)) };
    await read.end();
    const at = (id: string) => held.spot.visits.find((v) => v.id === id)!;
    expect([held.spot.about, at("v1").notes, at("v1").photos, at("v2").weather, at("v2").visitedAt])
      .toEqual(["New gate", "NEW NOTES", ["photos/v1-1-s.jpg"], NEW_SKY, RICH.visits[1]!.visitedAt - DAY]);
  });

  it("(T1658) nothing read: nothing is written, and the button can be pressed again", async () => {
    const read = slowRead();
    const { held } = mountState({ viewing: MOVED, visitSources: { source: {} as never } });
    fireEvent.click(screen.getByTestId("visit-card-v2"));
    await pressReadAgain();
    await read.end(false);
    expect(held.spot).toBe(MOVED);
    expect(screen.getByRole("button", { name: "Read the day again" }).getAttribute("aria-busy")).toBeNull();
  });

  it("removing a visit goes back to the spot only when the save worked; a failed save stays on the visit and says so", async () => {
    let fail = true;
    mountState({}, async () => { if (fail) throw new Error("disk full"); });
    fireEvent.click(screen.getByTestId("visit-card-v2"));
    const remove = async () => {
      fireEvent.click(screen.getByTestId("page-more"));
      fireEvent.click(screen.getByTestId("menu-remove"));
      await act(async () => { fireEvent.click(screen.getByLabelText("Confirm remove visit").querySelector("button[aria-label='Remove']")!); });
    };
    await remove();
    expect(screen.getByTestId("visit-title")).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
    fail = false;
    await remove();
    expect(screen.getByTestId("spot-title")).toBeTruthy();
  });

  it("(T1317 E) the LAST visit can be removed too: the spot stays, \"Visits · 0\", with Add a visit and the line that none is saved", async () => {
    const { saved } = mountState({ onAddVisit: () => {} });
    const remove = async (id: string) => {
      fireEvent.click(screen.getByTestId(`visit-card-${id}`));
      fireEvent.click(screen.getByTestId("page-more"));
      fireEvent.click(screen.getByTestId("menu-remove"));
      expect(screen.getByLabelText("Confirm remove visit").textContent).toContain("The spot and your other visits stay.");
      await act(async () => { fireEvent.click(screen.getByLabelText("Confirm remove visit").querySelector("button[aria-label='Remove']")!); });
    };
    await remove("v2");
    await remove("v1");
    const last = saved.at(-1)!;
    expect([last.id, last.title, last.about, last.visits]).toEqual(["spot_ab12", "Crossing tailout", "Park at the pull-out.", []]);
    expect(last.gauge).toEqual({ members: null, station: "S", trace: null });
    expect(screen.getByTestId("spot-title").textContent).toBe("Crossing tailout");
    expect(screen.getByText("Visits · 0")).toBeTruthy();
    expect(screen.getByTestId("spot-visits-none").textContent).toBe("No visit is saved for this spot yet.");
    expect(screen.getByTestId("visit-add")).toBeTruthy();
    expect(screen.queryByTestId(/^visit-card-/)).toBeNull();
  });
});

describe("<SpotHost> (T1700) what an edit saves, and when it is over", () => {
  const ask = () => screen.queryByLabelText("Unsaved changes");
  const answer = (name: string) => act(async () => { fireEvent.click(ask()!.querySelector(`button[aria-label='${name}']`)!); });

  // MUTATION: `onSaveInstead={p.onSave}` alone -> the question is still there
  it("\"Save and close\" saves and closes the question, on the visit's page and on the spot's", async () => {
    const { saved } = mountState();
    openEdit();
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "x" } });
    fireEvent.click(screen.getByText("Cancel"));
    await answer("Save and close");
    expect([saved.length, ask()]).toEqual([1, null]);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByLabelText("Edit spot"));
    fireEvent.change(screen.getByLabelText("Name this spot"), { target: { value: "New name" } });
    fireEvent.click(screen.getByText("Cancel"));
    await answer("Save and close");
    expect([saved.length, saved[1]!.title, ask()]).toEqual([2, "New name", null]);
  });

  /** photos whose picker answers at once, and what was deleted */
  const quickPhotos = () => {
    const removed: string[] = [];
    return { removed, photos: { store: { add: async () => "photos/v2-3.jpg", remove: async (r: string) => { removed.push(r); }, uri: async () => null },
                                sources: ["library"], pick: async () => [{ uri: "a" }] } as never };
  };
  const slowDay = () => {
    let end!: () => void;
    rereadVisit.mockImplementation((spot: Spot) => new Promise((done) => { end = () => done({ ok: true, spot }); }));
    return () => act(async () => { end(); });
  };

  // MUTATION: drop the `writing` guard in `dropVisitEdit` -> the saved visit's new photo is deleted
  it("left while the save is being WRITTEN: the visit is saved and its new photo's file stays", async () => {
    const { photos, removed } = quickPhotos();
    let written!: () => void;
    const { saved } = mountState({ photos }, () => new Promise((done) => { written = done; }));
    openEdit();
    await act(async () => { fireEvent.click(screen.getByLabelText("Add from photos")); });
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    fireEvent.click(screen.getByLabelText("Conditions"));
    await answer("Discard");
    await act(async () => { written(); });
    expect([saved[0]!.visits.find((v) => v.id === "v2")!.photos.at(-1), removed]).toEqual(["photos/v2-3.jpg", []]);
  });

  it("the question asked while a save runs goes when the save ends; a tab asked for meanwhile is then gone to", async () => {
    let end = slowDay();
    const { saved, toTab } = mountState({ visitSources: { source: {} as never } });
    openEdit();
    fireEvent.click(screen.getByTestId("visit-day-earlier"));
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    fireEvent.click(screen.getByText("Cancel"));
    expect(ask()).toBeTruthy();
    await end();
    expect([saved.length, ask()]).toEqual([1, null]);
    end = slowDay();
    openEditAgain();
    fireEvent.click(screen.getByTestId("visit-day-earlier"));
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    fireEvent.click(screen.getByLabelText("Conditions"));
    await end();
    expect([saved.length, toTab.mock.calls, ask()]).toEqual([2, [["conditions"]], null]);
  });

  // MUTATION: drop `if (!run.live) return` -> the discarded visit is saved
  it("Discard while the save reads the new day: nothing is saved, and the photo added in that edit is deleted", async () => {
    let end!: () => void;
    rereadVisit.mockImplementation((spot: Spot) => new Promise((done) => { end = () => done({ ok: true, spot }); }));
    const { photos, removed } = quickPhotos();
    const { saved } = mountState({ photos, visitSources: { source: {} as never } });
    openEdit();
    await act(async () => { fireEvent.click(screen.getByLabelText("Add from photos")); });
    fireEvent.click(screen.getByTestId("visit-day-earlier"));
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(screen.getByTestId("page-save").getAttribute("aria-busy")).toBe("true");
    fireEvent.click(screen.getByLabelText("Conditions"));       // a tab: asks first
    await answer("Discard");
    await act(async () => { end(); });
    expect([saved, removed]).toEqual([[], ["photos/v2-3.jpg"]]);
  });

  it("Save waits for a photo that is on its way, then saves it with the visit", async () => {
    let picked!: () => void;
    const photos = { store: { add: async () => "photos/v2-3.jpg", remove: async () => {}, uri: async () => null }, sources: ["library"],
                     pick: () => new Promise((done) => { picked = () => done([{ uri: "a" }]); }) } as never;
    const { saved } = mountState({ photos });
    openEdit();
    await act(async () => { fireEvent.click(screen.getByLabelText("Add from photos")); });
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(saved).toEqual([]);
    await act(async () => { picked(); });
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(saved[0]!.visits.find((v) => v.id === "v2")!.photos).toEqual(["photos/v2-1.jpg", "photos/v2-2.jpg", "photos/v2-3.jpg"]);
  });

  it("a folders file that cannot be read does not stop a new name from being saved: the folder is left as it was", async () => {
    const store: FolderStore = { load: () => { throw new Error("unreadable"); }, save: () => {} };
    const { saved } = mountState({ viewing: { ...RICH, folder: "f1" }, folders: store });
    fireEvent.click(screen.getByLabelText("Edit spot"));
    fireEvent.change(screen.getByLabelText("Name this spot"), { target: { value: "New name" } });
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(saved.map((s) => [s.title, s.folder])).toEqual([["New name", "f1"]]);
  });

  it("a location that comes after its edit was cancelled is not the parking of the next edit", async () => {
    let end!: () => void;
    const locate = { here: () => new Promise((done) => { end = () => done({ lat: 49.5, lon: -122.5, accuracy: 10 }); }) } as never;
    const { saved } = mountState({ locate });
    const edit = () => fireEvent.click(screen.getByLabelText("Edit spot"));
    edit();
    fireEvent.click(screen.getByText("Use my location"));
    fireEvent.click(screen.getByText("Cancel"));
    edit();
    await act(async () => { end(); });
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(saved.map((s) => s.parking)).toEqual([undefined]);
  });
});

describe("<SpotHost> the spot's name (T1317 review)", () => {
  it.each([["  Name  ", "Name"], ["   ", ""], ["", ""]])("saves %j as %j: trimmed, and a cleared name is untitled", async (typed, saved) => {
    const { saved: out } = mountState();
    fireEvent.click(screen.getByLabelText("Edit spot"));
    fireEvent.change(screen.getByLabelText("Name this spot"), { target: { value: typed } });
    await act(async () => { fireEvent.click(screen.getByTestId("page-save")); });
    expect(out[0]!.title).toBe(saved);
  });
});

describe("<SpotHost> what the pages say where something fails (T1317)", () => {
  it("a photo that cannot be added to a visit is said on the page and reported", async () => {
    const sunk: unknown[] = [];
    const off = setFailureSink((e) => { sunk.push(e); });
    const photos = { store: { add: async () => { throw new Error("disk full"); }, remove: async () => {}, uri: async () => null },
                     sources: ["library"], pick: async () => [{ uri: "file:///cache/a.jpg" }] } as never;
    mount({ photos, onPatchSpot: async () => {} });
    fireEvent.click(screen.getByTestId("visit-card-v1"));
    fireEvent.click(screen.getByLabelText("Edit visit"));
    await act(async () => { fireEvent.click(screen.getByLabelText("Add from photos")); });
    expect(screen.getByText(/The photo was not added \(disk full\)/)).toBeTruthy();
    expect(sunk.map((e) => (e as Error).message)).toContain("disk full");
    off();
  });

  it("Share with no share port says that sharing is not available, not nothing", () => {
    mount({ sharePort: null });
    fireEvent.click(screen.getByTestId("spot-share"));
    expect(screen.getByTestId("spot-share-said").textContent).toBe("Sharing is not available here.");
  });
});
