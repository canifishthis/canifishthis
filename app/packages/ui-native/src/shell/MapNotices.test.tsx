/** (T1314) The map's notices stand over the map under the search bar and add no height to its column. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LayoutWidthContext, NetContext, type NetState } from "@app/ui";
import { DFO_GAP_WORDS, NET_WORDS, RUN_WORDS, regsLapsedMap } from "@app/core";
import { MAP_GEOMETRY as G } from "@app/map";
import { LIGHT } from "../theme";
import * as links from "../openLink";
import { MapNotices, NOTICES_BELOW_BAR, noticesBesideSearch } from "./MapNotices";
import { TOP_BAR } from "../barParts";

afterEach(cleanup);
const NONE = { map: [], bell: [], close: () => {} };
const col = { mixedPair: false, unproven: false, vintage: {}, runs: { problem: null, again: () => {} }, standing: { map: [{ id: "runs", text: RUN_WORDS.stale }], bell: [], close: () => {} } } as never;
const net = { net: null, mode: { low: true, why: "measured", offline: false }, setting: "auto", setSetting: () => {} } as unknown as NetState;

describe("<MapNotices>", () => {
  it("is absolute, under the search bar's edge, and holds both notices when two come at once", () => {
    render(<NetContext.Provider value={net}><MapNotices col={col} lapsed={null} palette={LIGHT} top={96} left={0} onNet={() => {}} /></NetContext.Provider>);
    const strip = screen.getByTestId("map-notices");
    const st = getComputedStyle(strip);
    expect([st.position, st.top, st.right]).toEqual(["absolute", "96px", "66px"]);   // the right controls stay free
    expect(screen.getByTestId("lost-marks-runs")).toBeTruthy();
    expect(screen.getByTestId("net-status").textContent).toContain(NET_WORDS.banner.slow);
    expect(strip.contains(screen.getByTestId("lost-marks-runs")) && strip.contains(screen.getByTestId("net-status"))).toBe(true);
  });
  it("(T1470) starts below the day chip and the scale under it, never over them", () => {
    const chipBottom = G.cornerTop + G.dayChip;                 // from the search bar's edge: the corner's first row
    expect(NOTICES_BELOW_BAR).toBeGreaterThan(chipBottom + G.cornerGap + 24);
  });
  it("(T1652) the ended rules' bar: on the drawn rules only, opens the Province's page, has no close", () => {
    const open = vi.spyOn(links, "openLink").mockResolvedValue();
    const lapsed = regsLapsedMap("2027-03-31", new Date(2027, 3, 5, 12).getTime());
    const strip = (regsDrawn: boolean, l: typeof lapsed) => (
      <MapNotices col={{ mixedPair: false, unproven: false, vintage: {}, runs: { problem: null, again: () => {} }, standing: NONE, regsDrawn } as never} lapsed={l}
                  palette={LIGHT} top={96} left={0} onNet={() => {}} />);
    const { rerender } = render(strip(true, lapsed));
    const bar = screen.getByRole("link", { name: "Out of date: these rules were valid to Mar 31, 2027. Check the Province's rules." });
    expect(bar.textContent).toBe("Out of date: these rules were valid to Mar 31, 2027.Check the Province's rules");
    fireEvent.click(bar);
    expect(open.mock.calls).toEqual([[lapsed!.url]]);
    expect(screen.getByTestId("map-notices").querySelectorAll("[role=button]").length).toBe(0);
    rerender(strip(false, lapsed));   // Conditions, Facts, or water coloured by something else: no rules are drawn
    expect(screen.queryByTestId("rules-lapsed")).toBeNull();
    rerender(strip(true, null));      // in force
    expect(screen.queryByTestId("rules-lapsed")).toBeNull();
  });
  it("(T1655, owner 2026-12-19 \"B: Card beside search\") on a desktop: a card in the top row, beside the search field, with a close", () => {
    render(<LayoutWidthContext.Provider value={1512}><NetContext.Provider value={net}>
      <MapNotices col={{ ...(col as object), standing: NONE } as never} lapsed={null} palette={LIGHT} top={96} left={92} onNet={() => {}} />
    </NetContext.Provider></LayoutWidthContext.Provider>);
    const st = getComputedStyle(screen.getByTestId("map-net-notice"));
    expect([st.top, st.left]).toEqual([`${TOP_BAR.top}px`, `${92 + TOP_BAR.side + TOP_BAR.panel + 2 * TOP_BAR.side}px`]);
    expect(noticesBesideSearch()).toBe(TOP_BAR.side + TOP_BAR.panel + 2 * TOP_BAR.side);
    expect(screen.getByTestId("net-status-close").getAttribute("aria-label")).toBe(NET_WORDS.banner.close);
  });
  it("(T1820, owner 2026-12-22 \"it should be dismissable\") each missing thing is its own line, with a close that names it", () => {
    const close = vi.fn();
    const map = [{ id: "dfo", text: DFO_GAP_WORDS.map.missing }, { id: "gear", text: DFO_GAP_WORDS.map.gear }];
    render(<MapNotices col={{ ...(col as object), standing: { map, bell: [], close } } as never} lapsed={null} palette={LIGHT} top={96} left={0} onNet={() => {}} />);
    expect(screen.getAllByRole("alert").map((x) => x.textContent)).toEqual([
      "DFO closures did not load. A closed river may look open. The app will try again soon.",
      "Bait ban and fly-only marks did not load. The app will try again soon."]);
    fireEvent.click(screen.getByRole("button", { name: "Close. Bait ban and fly-only marks did not load. The app will try again soon." }));
    expect(close.mock.calls).toEqual([["gear"]]);
  });
});
