/**
 * T300 — the map key in few words, the fish obstacles' marks in it when that layer is on, the Runs map's vertical key,
 * and the More tab's copy of the map's sync button.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MAP_KEY, OBSTACLE_ICON_KINDS, syncVM, type DataInput } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { MapLegend } from "./shell/MapLegend";
import { RunsKeyGroups } from "./shell/InfoKey";
import { MiniMap } from "./MiniMap";
import { MoreScreen } from "./menu/MoreScreen";
import { LIGHT } from "./theme";

afterEach(cleanup);

// (T1211 review) THE KEY AS THE APP DRAWS IT: the day's status in (`statusOk`), so the Map tab's key is the floating Map key
// (`MapKey`), opened. A fake without `statusOk` drew the old bar, which the app no longer shows: the obstacles row vanished
// from phones while this passed.
const col = (obstacles: boolean) => ({
  flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer: "standard",
  salmonOffered: true, statusOk: true, isolated: null, isolate: () => {},
  layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles } } },
}) as never;
const legend = (obstacles: boolean) => {
  render(<MapLegend col={col(obstacles)} conditions={false} palette={LIGHT} theme="light" mapDay={null} />);
  fireEvent.click(screen.getByTestId("map-key-chip"));
  return screen.getByTestId("map-key-card");
};

describe("the map key (T300)", () => {
  it("says its rows in few words", () => {
    const t = legend(false).textContent!;
    for (const w of ["Closed", MAP_KEY.status.own, MAP_KEY.status.base, MAP_KEY.status.no_access, MAP_KEY.gear.fly, MAP_KEY.gear.bait, MAP_KEY.notFishing])
      expect(t).toContain(w);
    expect(t).not.toContain("regulations");
    // (T1822) the land's own group stands under the waters' rows, each area in a few words too
    const land = screen.getByTestId("legend-land").textContent!;
    expect(land).toBe("LandParkIndigenous landNo entry or no fishingPermission needed");
    // (T2120) and the card's one button is no row of it
    const all = screen.getByTestId("map-key-show-all").textContent!;
    expect(all).toBe("Show all");
    expect(t.replace(land, "").replace(all, "").length).toBeLessThan(105);
  });
  it("lists the fish obstacles' marks, one icon and a word each, only while that layer is on", () => {
    expect(legend(false).querySelector('[data-testid="legend-obstacles"]')).toBeNull();
    cleanup();
    const row = legend(true).querySelector('[data-testid="legend-obstacles"]')!;
    expect(row.textContent).toBe(OBSTACLE_ICON_KINDS.map((k) => MAP_KEY.obstacle[k]).join(""));
    expect(row.querySelectorAll("svg").length).toBe(OBSTACLE_ICON_KINDS.length);
  });
});

describe("the Runs map's key (T300, T1401)", () => {
  it("is the four states in the key card, each a line swatch and its plain label, named aloud", () => {
    render(<RunsKeyGroups theme="light" palette={LIGHT} today />);
    const key = screen.getByTestId("runs-key-card");
    expect(key.textContent).toBe(MAP_KEY.runs.rows.map((r) => r.label).join("") + "Far from the sea, fish get here later." + MAP_KEY.runsMore.stopTap);
    expect(key.getAttribute("aria-label")).toBe(`${MAP_KEY.runs.describe}. ${MAP_KEY.runsMore.stopTap}`);
    expect(screen.getAllByTestId("runs-key-row")).toHaveLength(MAP_KEY.runs.rows.length);
  });

  it("(T1674) on another day of the slider it says that day, never now", () => {
    render(<RunsKeyGroups theme="light" palette={LIGHT} today={false} />);
    const key = screen.getByTestId("runs-key-card");
    expect(screen.getAllByTestId("runs-key-row").map((e) => e.textContent))
      .toEqual(["Coming in from the sea on this day, or counted here", "Passing through", "A run here, not coming in on this day", "None recorded"]);
    expect(key.getAttribute("aria-label")).toBe("What the colours mean: coming in from the sea on this day or counted here, passing through, a run here but not coming in on this day, none recorded. Falls and dams can stop the fish. Tap a water to see.");
  });

  it("(T2125) far out the rows are squares, and it says that one river can colour a whole area; close they are lines", () => {
    const seen = [true, false].map((areas) => {
      const { unmount } = render(<RunsKeyGroups theme="light" palette={LIGHT} today areas={areas} />);
      const got = [screen.queryByTestId("runs-key-areas")?.textContent, screen.getByTestId("runs-key-dams").textContent,
                   screen.getByTestId("runs-key-card").getAttribute("aria-label")!.includes(MAP_KEY.runsMore.areas),
                   new Set(screen.getAllByTestId("runs-key-row").map((e) => (e.firstElementChild as HTMLElement).innerHTML.replace(/rgb\([^)]*\)|#[0-9a-f]{6}/gi, ""))).size === 1];
      unmount();
      return got;
    });
    expect(seen).toEqual([[MAP_KEY.runsMore.areas, MAP_KEY.runsMore.stop, true, true], [undefined, MAP_KEY.runsMore.stopTap, false, false]]);
  });

  it("(T1553) only 'Passing through' is the dashed line swatch, as the map draws that stream; the others stay solid", () => {
    render(<RunsKeyGroups theme="light" palette={LIGHT} today />);
    const rows = screen.getAllByTestId("runs-key-row");
    MAP_KEY.runs.rows.forEach((r, i) => {
      expect(rows[i]!.querySelectorAll('[data-testid="swatch-dotted"]')).toHaveLength(r.state === "pass" ? 1 : 0);
      expect(rows[i]!.querySelectorAll('[data-testid="swatch-line"]')).toHaveLength(r.state === "pass" ? 0 : 1);
    });
  });
});

describe("the More tab's sync button (T300)", () => {
  const NOW = Date.now();
  const DATA: DataInput = {
    sources: { synopsis: { title: "Synopsis", date: null }, basemap: { date: "2026-03-05" } },
    validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
    feedFetchedAt: new Date(NOW - 3.6e6).toISOString(), now: NOW, newRelease: null, forecastIssuedAt: new Date(NOW - 3.6e6).toISOString(),
  };
  const sync = syncVM({ feed: true, feedFetchedAt: DATA.feedFetchedAt!, checkedAt: null, checking: false, newRelease: null, now: NOW });
  const more = (onSync: () => void, s = sync) => render(
    <LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                  onPick={() => {}} sync={s} onSync={onSync} />
    </LayoutWidthContext.Provider>);
  it("is the map's own button in the same state, and a press checks now", () => {
    const onSync = vi.fn();
    more(onSync);
    const b = screen.getByTestId("more-sync-button");
    expect(b.getAttribute("aria-label")).toBe(sync.label);
    fireEvent.click(b);
    expect(onSync).toHaveBeenCalledTimes(1);
  });
  it("shows the checking state as the map's does: disabled and busy", () => {
    const checking = syncVM({ feed: true, feedFetchedAt: DATA.feedFetchedAt!, checkedAt: null, checking: true, newRelease: null, now: NOW });
    more(() => {}, checking);
    expect(screen.getByTestId("more-sync-button").getAttribute("aria-busy")).toBe("true");
  });
  it("is not drawn with nothing to sync", () => {
    render(
      <LayoutWidthContext.Provider value={null}>
        <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} />
      </LayoutWidthContext.Provider>);
    expect(screen.queryByTestId("more-sync-button")).toBeNull();
  });
});

describe("a map inside a swiping page keeps its own touches on the web (T300)", () => {
  it("its box is touch-action none, so the page's pan-y does not take a vertical drag or a pinch from the map", async () => {
    render(<MiniMap at={{ atlas: "a", basemap: "b" } as never} palette={LIGHT} theme="light" hint="the map"
                    camera={{ lat: 49, lon: -122, zoom: 9 } as never} />);
    const box = screen.getByText("the map").parentElement!.parentElement!;
    expect(box.style.touchAction).toBe("none");
  });
});
