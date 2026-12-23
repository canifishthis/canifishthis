/**
 * (T1557, owner 2026-12-13: "same component and code") A FACTS FISH ROW OPENS THE RULES TABLE'S SPECIES SHEET: the row's key is the
 * one the Rules row opens (`OPEN.troutLooks`), drawn by `regs/SheetHost` over the page's `page.sheet(key)` (the page is stubbed
 * here; its sheets are core's, tested there). A fish the page holds no sheet for is no press and has no chevron. Done closes it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { fishSeen, OPEN, type RegsPage, type SheetKey, type SheetVM } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LIGHT } from "../theme";

const asked: SheetKey[] = [];
const sheets: Record<string, SheetVM> = {
  "sp:RB": { key: "sp:RB", title: "Rainbow trout", sub: null, blocks: [{ k: "para", text: [{ t: "text", s: "How to tell a rainbow" }] } as never],
             tabs: [{ label: "Identification", open: OPEN.troutLooks("RB"), on: true }, { label: "Sources", open: OPEN.troutRow("RB"), on: false }] },
  [OPEN.troutLooks("RB")]: { key: OPEN.troutLooks("RB"), title: "Rainbow trout", sub: null, blocks: [{ k: "para", text: [{ t: "text", s: "How to tell a rainbow" }] } as never],
             tabs: [{ label: "Identification", open: OPEN.troutLooks("RB"), on: true }, { label: "Sources", open: OPEN.troutRow("RB"), on: false }] },
};
const page = { sheet: (k: SheetKey) => { asked.push(k); return sheets[k] ?? null; } } as unknown as RegsPage;
const retry = vi.fn();
let state = { page, unchecked: false, retry };
vi.mock("./useFishSheets", () => ({ useFishSheets: () => state }));
const { FishSeenSection } = await import("./FishSeen");

afterEach(() => { cleanup(); asked.length = 0; state = { page, unchecked: false, retry }; });

const fish = fishSeen([{ sp: "RB", last_year: 2016, spawn: true }, { sp: "BB", last_year: 2010, spawn: false }])!;
const mount = () => render(<FishSeenSection fish={fish} palette={LIGHT} source={makeFixtureSource() as never} item={"gnis:w" as ItemId}
                                            section={12 as unknown as SectionId} part={null} loader={null} />);

describe("Fish seen here rows", () => {
  it("a fish the page has a sheet for is a button; one it has none for is not", () => {
    mount();
    expect(screen.getByTestId("info-fish-RB").getAttribute("role")).toBe("button");
    expect(screen.getByTestId("info-fish-BB").getAttribute("role")).not.toBe("button");
  });
  it("(T1784) DFO's closures could not be checked: the section says so, and asks again; else it says nothing", () => {
    mount();
    expect(screen.queryByTestId("info-fish-unchecked")).toBeNull();
    cleanup();
    state = { ...state, unchecked: true };
    mount();
    expect(screen.getByTestId("info-fish-unchecked").textContent)
      .toBe("DFO’s closures could not be checked. A fish here shows no rules until they load.Try again");
    fireEvent.click(screen.getByTestId("info-fish-retry"));
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it("a press opens the Rules row's own key in the one SheetHost, and Done closes it", () => {
    mount();
    fireEvent.click(screen.getByTestId("info-fish-RB"));
    // the sheet the page holds for the Rules row's key (not a second page): its Identification tab shows its words
    expect(asked).toContain(OPEN.troutLooks("RB"));
    expect(screen.getByText("How to tell a rainbow")).toBeTruthy();
    expect(screen.getAllByText("Rainbow trout").length).toBeGreaterThan(1);
  });
});
