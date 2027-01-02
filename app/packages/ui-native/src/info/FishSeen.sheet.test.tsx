/**
 * (T1557, T1784) A FACTS FISH ROW OPENS THE SHEET ITS PAGE HOLDS (what the fish looks like, `useFishSheets`): the row's key is the
 * fish's picture key, drawn by `regs/SheetHost` over the page's `page.sheet(key)` (the page is stubbed
 * here; its sheets are core's, tested there). A fish the page holds no sheet for is no press and has no chevron. Done closes it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { fishSeen, type RegsPage, type SheetKey, type SheetVM } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LIGHT } from "../theme";

const asked: SheetKey[] = [];
const sheets: Record<string, SheetVM> = {
  "sp:RB": { key: "sp:RB", title: "Rainbow trout", sub: null, blocks: [{ k: "para", text: [{ t: "text", s: "How to tell a rainbow" }] } as never] },
};
const page = { sheet: (k: SheetKey) => { asked.push(k); return sheets[k] ?? null; } } as unknown as RegsPage;
vi.mock("./useFishSheets", () => ({ useFishSheets: () => page }));
const { FishHere } = await import("./FishSeen");

afterEach(() => { cleanup(); asked.length = 0; });

const fish = fishSeen([{ sp: "RB", last_year: 2016, spawn: true }, { sp: "BB", last_year: 2010, spawn: false }])!;
const mount = () => render(<FishHere fish={fish} palette={LIGHT} source={makeFixtureSource() as never} item={"gnis:w" as ItemId}
                                            section={12 as unknown as SectionId} part={null} loader={null} />);

describe("Fish seen here rows", () => {
  it("a fish the page has a sheet for is a button; one it has none for is not", () => {
    mount();
    expect(screen.getByTestId("info-fish-RB").getAttribute("role")).toBe("button");
    expect(screen.getByTestId("info-fish-BB").getAttribute("role")).not.toBe("button");
  });
  it("(T2212) the year stands in the row that gives it room under the name; a fish stocked since says that", () => {
    mount();
    expect(within(screen.getByTestId("info-fish-BB")).getByTestId("name-value").textContent).toBe("Burbot2010");
    cleanup();
    const put = fishSeen([{ sp: "CT", last_year: 1977, spawn: false }, { sp: "RB", last_year: 2020, spawn: false }, { sp: "KO", last_year: null, spawn: false }], null, "lake",
      [["2026-06-02", "WCT", "Fry", 500, 5, "2026-06-03"], ["2019-06-02", "RB", "Fry", 500, 5, "2026-06-03"]])!;
    expect(put.rows.map((r) => [r.code, r.when, r.label])).toEqual([["RB", "2020", "Rainbow trout. Last seen 2020."], ["CT", "stocked 2026", "Cutthroat trout. Stocked 2026."], ["KO", null, "Kokanee."]]);
    // "last seen" stands over the years only where a fish has one
    expect([put.lastSeen, fishSeen([{ sp: "KO", last_year: null, spawn: false }])!.lastSeen]).toEqual(["last seen", null]);
  });
  it("a press opens the fish's picture key in the one SheetHost", () => {
    mount();
    fireEvent.click(screen.getByTestId("info-fish-RB"));
    expect(asked).toContain("sp:RB");
    expect(screen.getByText("How to tell a rainbow")).toBeTruthy();
    expect(screen.getAllByText("Rainbow trout").length).toBeGreaterThan(1);
  });
});
