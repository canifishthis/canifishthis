/** (T1152) The box at the foot of a water's Rules page: a row per water that opens it, and on the website a link per region. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ItemId } from "@app/data";
import { LIGHT } from "../theme";
import { NearbyWaters } from "./NearbyWaters";

afterEach(cleanup);
const PITT = { item: "gnis:1" as ItemId, name: "Pitt River", part: 0 }, STAVE = { item: "gnis:2" as ItemId, name: "Stave River", part: 3 };

describe("(T1152) NearbyWaters", () => {
  it("names each water and opens the one pressed, on its part that is near", () => {
    const onOpen = vi.fn();
    render(<NearbyWaters near={{ waters: [PITT, STAVE], regions: [] }} palette={LIGHT} onOpen={onOpen} />);
    expect(screen.getByTestId("nearby-waters").textContent).toBe("Nearby watersPitt RiverStave River");
    fireEvent.click(screen.getByTestId("nearby-gnis:2"));
    expect(onOpen.mock.calls).toEqual([["gnis:2", 3]]);
  });
  it("on the website each region is a real link to its page", () => {
    render(<NearbyWaters near={{ waters: [PITT], regions: [2, 7] }} palette={LIGHT} onOpen={() => {}} />);
    expect([2, 7].map((n) => { const a = screen.getByTestId(`nearby-region-${n}`); return [a.tagName, a.getAttribute("href"), a.textContent]; }))
      .toEqual([["A", "/region/2", "All of Region 2"], ["A", "/region/7", "All of Region 7"]]);
  });
  it("nothing to name: no box", () => {
    render(<NearbyWaters near={{ waters: [], regions: [] }} palette={LIGHT} onOpen={() => {}} />);
    expect(screen.queryByTestId("nearby-waters")).toBeNull();
  });
});

describe("(T1152) siteHref", () => {
  it("a phone has no page of the website to link to: no region link, no link in its first-visit notice", async () => {
    expect((await import("../siteHref.native")).siteHref("/regions")).toBeNull();
  });
});
