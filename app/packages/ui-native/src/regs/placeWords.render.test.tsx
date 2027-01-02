/**
 * (T1191 P3, T1425 pick B) THE PLACE WORDS AS DRAWN: the page's place chips after the access tags in the one chip row
 * (and alone where the part has no tags), the shared-name line under the water's name on every view's name row, and a
 * shared-name water's search row saying the card's line. The words are core's (pinned whole in header.test.ts and
 * search.test.ts); these pin where they are drawn and in what order.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NO_ACCESS_TAGS, type AccessDraw, type PlaceChip } from "@app/core";
import { AccessNoticeBlock, LAND_TAG_TINT } from "./AccessNoticeBlock";
import { WaterTitle } from "../WaterFrame";
import { WaterWhereContext } from "../waterWhere";
import { SearchSheet } from "../SearchSheet";
import { sheetRows } from "../search/rows";
import { LIGHT, laid } from "../theme";

afterEach(cleanup);

const TAGS: AccessDraw = { kind: "tags", frame: { tags: [{ tier: "no_access", tag: "No public access", warn: true, areas: [] }],
                                                  text: "Part of this water is on land with no public access." } };
const PLACE: readonly PlaceChip[] = [{ text: "Closed: Skeena River Eco Reserve", tone: "closed", rank: 4 },
                                     { text: "In Strathcona Park", tone: "area", rank: 6 }];
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
const chipWords = () => screen.queryAllByTestId(/^(access-tag|access-tag-warn|place-chip-.*)$/).map((n) => n.textContent);

// MUTATION (run 2026-12-08): draw the place chips before the tags in `TagRow` -> the first test fails (order); return null
// for a tags frame with no tags (the old line) -> the second fails (no "place-chips" row); drop the WaterWhereContext read
// in `WaterTitle` -> the third fails; leave `same` null in `sheetRows` -> the fourth reads "Lake · Region 5 · … · 20 km".
describe("(T1191 P3, T1425 B) the place words as drawn", () => {
  // (T1554, owner 2026-12-13: "why does on Chilliwack lake the ... card not have the same color as the other land use ones")
  it("a park's place chip wears the map's park colour, a bar and a tint, like the land tags beside it; another area stays plain", () => {
    render(<AccessNoticeBlock access={TAGS} palette={LIGHT} place={[{ text: "In Strathcona Park", tone: "area", rank: 6, land: "park" },
                                                                    { text: "Creston Valley WMA rules", tone: "area", rank: 5 }]} />);
    const [park, wma] = screen.getAllByTestId("place-chip-area");
    expect(park!.style.borderLeftColor).toBe(rgb(LIGHT.park));
    expect(park!.style.backgroundColor).toBe(rgb(laid(LIGHT.park, LIGHT.card, LAND_TAG_TINT)));
    expect(wma!.style.borderLeftColor).not.toBe(rgb(LIGHT.park));
  });
  it("the place chips follow the access tags in the one row; the row's spoken name says them all", () => {
    render(<AccessNoticeBlock access={TAGS} palette={LIGHT} place={PLACE} />);
    expect(chipWords()).toEqual(["No public access", "Closed: Skeena River Eco Reserve", "In Strathcona Park"]);
    expect(screen.getByTestId("access-tags").getAttribute("aria-label"))
      .toBe("No public access, Closed: Skeena River Eco Reserve, In Strathcona Park. Part of this water is on land with no public access.");
  });
  it("a part with no access tags still draws its place chips, said not pressed; none at all draws nothing", () => {
    const r = render(<AccessNoticeBlock access={{ kind: "tags", frame: NO_ACCESS_TAGS }} palette={LIGHT} place={PLACE} />);
    expect([chipWords(), screen.getByTestId("place-chips").getAttribute("aria-label"), screen.queryByRole("button")])
      .toEqual([["Closed: Skeena River Eco Reserve", "In Strathcona Park"], "Closed: Skeena River Eco Reserve, In Strathcona Park", null]);
    r.rerender(<AccessNoticeBlock access={{ kind: "tags", frame: NO_ACCESS_TAGS }} palette={LIGHT} />);
    expect(screen.queryByTestId("place-chips")).toBeNull();
  });
  it("the shared-name line sits under the water's name; a name of its own has none", () => {
    const r = render(<WaterWhereContext.Provider value="Cariboo · near 100 Mile House"><WaterTitle name="Moose Lake" palette={LIGHT} /></WaterWhereContext.Provider>);
    expect(screen.getByTestId("water-title").textContent).toBe("Moose LakeCariboo · near 100 Mile House");
    r.rerender(<WaterTitle name="Cultus Lake" palette={LIGHT} />);
    expect([screen.getByTestId("water-title").textContent, screen.queryByTestId("water-same-name")]).toEqual(["Cultus Lake", null]);
  });
  it("a shared-name water's search row says the card's line, its region and town once", () => {
    const moose = { item: "gnis:1", name: "Moose Lake", kind: "lake", matchedAs: null, pieces: 1, size: null, areaHa: null,
                    near: { name: "100 Mile House", km: 20.4 }, regions: ["5"], mus: ["5-2"] };
    const session = { results: { waters: [moose, { ...moose, item: "gnis:2", near: { name: "Kimberley", km: 8 }, regions: ["4"], mus: ["4-20"] }],
                                 places: [], pointers: [] }, typed: true, busy: false, failed: false, none: false, focus: null,
                      town: { state: "idle" }, size: "half", gauges: [], sameNames: new Map([["gnis:1", "Cariboo · near 100 Mile House"]]) } as never;
    const pick = { selected: null, town: null } as never;
    expect(sheetRows(pick, session).flatMap((r) => (r.t === "water" ? [r.same] : []))).toEqual(["Cariboo · near 100 Mile House", null]);
    render(<SearchSheet open top={0} palette={LIGHT} session={session} pick={pick} onAct={() => {}}
                        onOpenWater={() => {}} onClose={() => {}} statusIndex={null} source={{} as never} />);
    expect(screen.getByText("Lake · Cariboo · near 100 Mile House · MU 5-2")).toBeTruthy();
    expect(screen.getByText("Lake · Region 4 · MU 4-20 · near Kimberley · 8 km away")).toBeTruthy();
  });
});
