/** (T1810) A water opened from a town's "Water near" list says which town and how far: the opener picks the part nearest it. */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SearchSheet } from "./SearchSheet";
import { SEARCH_BAR, SEARCH_FIND } from "@app/core";
import { LIGHT } from "./theme";

afterEach(cleanup);

const TOWN = { place: "1", name: "Test Town", kind: "town", lat: 48.8, lon: -124.05, pop: 100 };
const NEAR = { item: "gnis:1", name: "Test River", kind: "stream", km: 0.05 };
const HIT = { ...NEAR, matchedAs: null, pieces: 1, size: null, areaHa: null, near: null };
const sheet = (pick: object, town: object, waters: object[]) => {
  const open = vi.fn();
  render(<SearchSheet open top={0} palette={LIGHT} onAct={() => {}} onOpenWater={open} onClose={() => {}} statusIndex={null}
                      source={{} as never} day={new Date(2026, 1, 1)} pick={pick as never}
                      session={{ results: { waters, places: [], pointers: [] }, gauges: [], typed: true, busy: false, failed: false, none: false,
                                 focus: null, town, size: "full" } as never} />);
  fireEvent.click(screen.getByTestId("search-open"));
  return open.mock.calls;
};
const selected = { kind: "water", item: NEAR.item, name: NEAR.name };

it("(T2144) nothing found: what to try next, and what the search knows, under the one sentence", () => {
  // MUTATION: the four lines under it not drawn
  render(<SearchSheet open top={0} palette={LIGHT} onAct={() => {}} onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} day={new Date(2026, 1, 1)}
                      pick={{ selected: null, town: null } as never} session={{ results: { waters: [], places: [], pointers: [] }, gauges: [], typed: true, busy: false, failed: false, none: true,
                                                                               focus: null, town: null, size: "full" } as never} />);
  for (const line of [SEARCH_BAR.none, ...SEARCH_BAR.noneTry, SEARCH_BAR.start, SEARCH_FIND.hint]) expect(screen.getByText(line), line).toBeTruthy();
});

it("from the town's list: the town's point and the water's distance; from its own name: neither", () => {
  expect(sheet({ selected, town: TOWN }, { state: "ready", value: { place: TOWN, near: [NEAR], sections: [] } }, []))
    .toEqual([["gnis:1", { at: { lat: 48.8, lon: -124.05 }, km: 0.05 }]]);
  cleanup();
  expect(sheet({ selected, town: null }, { state: "idle" }, [HIT])).toEqual([["gnis:1"]]);
});
