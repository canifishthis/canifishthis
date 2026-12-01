/** (T1314) The map's notices stand over the map under the search bar and add no height to its column. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NetContext, type NetState } from "@app/ui";
import { NET_WORDS } from "@app/core";
import { LIGHT } from "../theme";
import { MapNotices } from "./MapNotices";

afterEach(cleanup);
const col = { mixedPair: false, unproven: false, vintage: {}, runsProblem: "stale" } as never;
const net = { net: null, mode: { low: true, why: "measured", offline: false }, setting: "auto", setSetting: () => {} } as unknown as NetState;

describe("<MapNotices>", () => {
  it("is absolute, under the search bar's edge, and holds both notices when two come at once", () => {
    render(<NetContext.Provider value={net}><MapNotices col={col} palette={LIGHT} top={96} left={0} onNet={() => {}} /></NetContext.Provider>);
    const strip = screen.getByTestId("map-notices");
    const st = getComputedStyle(strip);
    expect([st.position, st.top, st.right]).toEqual(["absolute", "96px", "66px"]);   // the right controls stay free
    expect(screen.getByTestId("runs-problem")).toBeTruthy();
    expect(screen.getByTestId("net-status").textContent).toContain(NET_WORDS.banner.slow);
    expect(strip.contains(screen.getByTestId("runs-problem")) && strip.contains(screen.getByTestId("net-status"))).toBe(true);
  });
});
