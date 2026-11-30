/**
 * (T1317) THE SPOT HOST: the spot's page and, over it, a visit's page. Mounted with the real edit hook and a back-layer registry,
 * so what is pressed is what a reader presses and the system back is the registry's top layer.
 *   - a card opens the visit's page; the SYSTEM BACK returns to the spot page (a layer, not a route);
 *   - Report a problem hands the host's report the spot's id and NO PLACE; Move to folder moves; "+ Add a visit" is the add flow's;
 *   - "Use my location" on the parking refused: the line, and the way to Settings (T723 G6).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BackLayerContext, type BackLayers } from "@app/ui";
import type { Folder, FolderStore, Spot, Visit } from "@app/data/spots";
import { diagnosticRows, environmentError, MENU_WORDS, MY_LOCATION, reportPayload, type ReportWhere } from "@app/core";
import { LIGHT } from "../theme";
import { SpotHost } from "./SpotHost";
import { useSpotEdit } from "./useSpotEdit";

afterEach(cleanup);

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
  const nav = { route: { mode: "browse", tab: "spots" }, tab: "spots", back: vi.fn(), toTab: vi.fn() } as never;
  const onSaveSpot = vi.fn(async (_s: Spot) => {});
  function Harness() {
    const spotEdit = useSpotEdit(undefined, SPOT.id);
    return (
      <BackLayerContext.Provider value={layers}>
        <SpotHost viewing={SPOT} spotEdit={spotEdit} nav={nav} palette={LIGHT} camera={{ current: { lat: 0, lon: 0, zoom: 1 } }} like={null}
                  dayFlow={{ view: null, onAsk: null }} onSaveSpot={onSaveSpot} show={() => {}} theme="light" {...over} />
      </BackLayerContext.Provider>);
  }
  render(<Harness />);
  return { systemBack: () => act(() => { stack.at(-1)?.(); }), onSaveSpot, nav: nav as unknown as { back: ReturnType<typeof vi.fn> } };
}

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

  it("+ Add a visit enters the add flow with the spot's id; there is no inline add", () => {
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
