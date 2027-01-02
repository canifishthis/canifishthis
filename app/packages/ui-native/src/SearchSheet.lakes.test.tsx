/** (T2200, owner 2027-01-02 "C: one result + Show all 72 lakes") A GROUP OF LAKES IN SEARCH'S SHEET: one row; a tap picks all of them, Open opens the biggest,
 *  and "Show all" lists every lake, each with its own way in. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { FlatList } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import { NO_PICK, resultGroups, searchStep, targetKey, type SearchPick } from "@app/ui";
import { LIGHT } from "./theme";
import { SearchSheet } from "./SearchSheet";
import { sheetRows } from "./search/rows";
import { keyStops } from "./search/keys";

vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
afterEach(cleanup);
const lake = (item: string, areaHa: number) => ({ item, name: "Jennings Lakes", kind: "lake", matchedAs: null, pieces: 1, size: null, areaHa, near: null, regions: ["6"], mus: ["6-25"] });
const LAKES = [lake("wbk:1", 5.7), lake("wbk:2", 897), lake("wbk:3", 36), lake("wbk:4", 2)];
const session = (size = "full") => ({ results: { waters: LAKES, places: [], pointers: [], query: "jennings" }, gauges: [], typed: true, busy: false, failed: false, none: false, focus: null,
  town: { state: "idle" }, size, sameNames: new Map(LAKES.map((l, i) => [l.item, `Skeena · 126.${i + 1} km W of Lower Post`])),
  lakeGroups: new Map([["wbk:1", "wbk:1"], ["wbk:2", "wbk:1"], ["wbk:3", "wbk:1"]]) }) as never;
let pickNow: SearchPick = NO_PICK;
function Sheet({ opened = () => {}, known = true }: { opened?: (item: string) => void; known?: boolean }) {
  const [pick, setPick] = useState<SearchPick>(NO_PICK);
  pickNow = pick;
  return <GestureHandlerRootView><SearchSheet open top={60} palette={LIGHT} pick={pick} onAct={(a) => setPick((p) => searchStep(p, a).pick)} onOpenWater={opened}
    onClose={() => {}} statusIndex={null} source={makeFixtureSource()} session={{ ...(session(pick.selected ? "half" : "full") as object), ...(known ? null : { lakeGroups: new Map() }) } as never} /></GestureHandlerRootView>;
}
const names = () => screen.getAllByTestId("hit-name").map((n) => n.textContent);
const press = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("(T2200) a group of lakes in the sheet", () => {
  it("one row for the group, one for the lake that is not in it (whose line keeps the decimals in the group's), and the heading counts results", () => {
    render(<Sheet />);
    expect(names()).toEqual(["Jennings Lakes", "Jennings Lakes"]);
    expect(screen.getByText("3 lakes · Skeena · 126.2 km W of Lower Post · MU 6-25")).toBeTruthy();
    expect(screen.getByText("2 named waters")).toBeTruthy();
    expect(screen.queryByTestId("search-all-lakes")).toBeNull();
  });
  it("a tap picks every lake of it; Open opens the biggest", () => {
    const opened = vi.fn();
    render(<Sheet opened={opened} />);
    press(/^Show Jennings Lakes, 3 lakes/);
    expect(pickNow.selected).toEqual({ kind: "water", item: "wbk:2", name: "Jennings Lakes", lakes: ["wbk:2", "wbk:3", "wbk:1"] });
    fireEvent.click(screen.getByTestId("search-open"));
    expect(opened.mock.calls[0]![0]).toBe("wbk:2");
  });
  it("\"Show all 3 lakes\" lists them by size, each picked and opened as itself; the list stays as one is picked", () => {
    const opened = vi.fn();
    render(<Sheet opened={opened} />);
    press(/^Show Jennings Lakes, 3 lakes/);
    expect(screen.getByTestId("search-all-lakes").textContent).toBe("Show all 3 lakes");
    fireEvent.click(screen.getByTestId("search-all-lakes"));
    expect(names()).toEqual(["Jennings Lakes", "897 ha", "36 ha", "5.7 ha", "Jennings Lakes"]);
    press(/^Show Jennings Lakes, 36 ha, 126.3 km W of Lower Post/);
    expect([pickNow.selected && targetKey(pickNow.selected), names().length]).toEqual(["item:wbk:3", 5]);
    fireEvent.click(screen.getByTestId("search-open"));
    expect(opened.mock.calls[0]![0]).toBe("wbk:3");
  });
  it("the group and its biggest lake are two picks, and the arrow keys reach every one", () => {
    const pick = { selected: { kind: "water", item: "wbk:2", name: "Jennings Lakes" }, town: null, openLakes: "wbk:2" } as unknown as SearchPick;
    const rows = sheetRows(pick, session());
    expect(keyStops(rows, pick)).toEqual(["g:wbk:2", "w:wbk:2", "go:w:wbk:2", "w:wbk:3", "w:wbk:1", "w:wbk:4"]);
    const closed = { selected: { ...pick.selected, lakes: ["wbk:2", "wbk:3", "wbk:1"] }, town: null } as unknown as SearchPick;
    expect(keyStops(sheetRows(closed, session()), closed)).toEqual(["g:wbk:2", "go:g:wbk:2", "lakes:wbk:2", "w:wbk:4"]);
  });
  it("a lake picked before its group was known stays picked, with its Open, among the group's lakes", () => {
    const pick = { selected: { kind: "water", item: "wbk:3", name: "Jennings Lakes" }, town: null } as unknown as SearchPick, rows = sheetRows(pick, session());
    expect(keyStops(rows, pick)).toEqual(["g:wbk:2", "w:wbk:2", "w:wbk:3", "go:w:wbk:3", "w:wbk:1", "w:wbk:4"]);
  });
  it("the list goes to a lake again when its group forms after the tap, and stays when one of an open group is pressed", () => {
    const to = vi.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {}), { rerender } = render(<Sheet known={false} />);
    press(/^Show Jennings Lakes, .*126\.3 km/);
    to.mockClear();
    rerender(<Sheet />);
    expect(to.mock.calls[0]?.[0]).toMatchObject({ index: 3, viewPosition: 0 });             // heading, group, 897 ha, this one
    cleanup(); render(<Sheet />);
    press(/^Show Jennings Lakes, 3 lakes/); fireEvent.click(screen.getByTestId("search-all-lakes"));
    to.mockClear();
    press(/^Show Jennings Lakes, 36 ha/);
    expect(to).not.toHaveBeenCalled();
    to.mockRestore();
  });
  it("the list is the same one as a group is picked and opened, so it does not go back to its top", () => {
    render(<Sheet />);
    const list = screen.getByTestId("search-list");
    press(/^Show Jennings Lakes, 3 lakes/);
    fireEvent.click(screen.getByTestId("search-all-lakes"));
    press(/^Show Jennings Lakes, 36 ha/);
    expect(screen.getByTestId("search-list")).toBe(list);
  });
  it("no group known: every lake has its row", () => {
    const g = resultGroups({ waters: LAKES as never, places: [] })[0]!;
    expect(g.kind === "waters" && [g.title, g.waters.length]).toEqual(["4 named waters", 4]);
  });
});

describe("(T2211) back from a gauge opened from the list", () => {
  it("the list comes to where it stood, once, and only for the same words", () => {
    const to = vi.spyOn(FlatList.prototype, "scrollToOffset").mockImplementation(() => {});
    const sheet = (place: { current: { q: string; y: number } | null }) => render(<GestureHandlerRootView><SearchSheet open top={60} palette={LIGHT} pick={NO_PICK} onAct={() => {}} onOpenWater={() => {}}
      onClose={() => {}} statusIndex={null} source={makeFixtureSource()} session={session()} place={place} /></GestureHandlerRootView>);
    const other = { current: { q: "fraser", y: 300 } };
    sheet(other);
    expect(to).not.toHaveBeenCalled();
    cleanup();
    const same = { current: { q: "jennings", y: 300 } };
    sheet(same);
    expect([to.mock.calls[0], same.current]).toEqual([[{ offset: 300, animated: false }], null]);
    to.mockRestore();
  });
});
