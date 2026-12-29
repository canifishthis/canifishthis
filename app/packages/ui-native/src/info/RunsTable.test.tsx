/**
 * (T1332, owner's pick F5) THE FISH-RUNS TABLE as drawn, on frozen run sheets (the Fraser at Hope, the Englishman):
 *   - a row per fish in the card's order, twelve month cells, each cell split by the seasons in it, the colours NAMED in a key,
 *     the day shown named under the table;
 *   - a fish is a button with `aria-expanded`: a tap opens its lanes under it (the season named beside each bar, the dates in
 *     words, DFO counts), a second tap closes it; another fish's stay as they were;
 *   - READABLE: no text is smaller than the app's `small` size, and a month letter is 12 px or more.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { RUN_WORDS, runsTable } from "@app/core";
import { LIGHT } from "../theme";
import { TYPE } from "../type";
import { RunsTableView } from "./RunsTable";
import { englishmanRiver, fraserHope } from "./fixtures";

afterEach(cleanup);
const draw = (vm = fraserHope()) => render(<RunsTableView table={runsTable(vm)!} palette={LIGHT} />);
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
const button = (code: string) => screen.getByTestId(`runs-fish-${code}`);

describe("the F5 table", () => {
  it("(T2125) a fish counted in one year names that year once, never a range of one", () => {
    const vm = fraserHope();
    const counts = { series: [{ label: "Total spawners", latest: "Latest count 96,390 (1969)", trend: null, none: null, bars: [{ year: 1969, n: 96390, h: 1, label: "1969: 96,390" }] }] };
    draw({ ...vm, rows: vm.rows.map((r) => ({ ...r, counts: counts as never })) });
    fireEvent.click(button("PK"));
    expect(screen.getAllByTestId("runs-counts")[0]!.textContent).toMatch(/^Total spawners1969Latest/);
  });
  it("the Fraser at Hope: a row per fish in the card's order, each said whole for a screen reader", () => {
    draw();
    expect(screen.getAllByTestId("runs-fish").map((r) => within(r).getAllByRole("button")[0]!.getAttribute("aria-label"))).toEqual([
      "Steelhead. Coming in from the sea. Summer: May–Nov; Winter: Nov–Apr.",
      "Chinook salmon. Coming in from the sea. Spring: Apr–Aug; Summer: May–Sep; Fall: Aug–Oct; Other: Aug–Oct.",
      "Coho salmon. Coming in from the sea. Run: Sep–Oct.",
      "Sockeye salmon. Coming in from the sea. Early: Jun–Jul; Early summer: Jun–Sep; Summer: Jul–Sep; Late: Jul–Sep; Other: Jun–Aug.",
      "Pink salmon. Coming in from the sea. Run: Aug–Sep.",
      "Chum salmon. Not coming in from the sea. Run: Sep–Nov.",
    ]);
  });
  it("(T1688) a fish of one brood line says its years under its name, in the water or not; the others say nothing", () => {
    const vm = fraserHope();
    draw({ ...vm, rows: vm.rows.map((r) => (/^Pink/.test(r.title) ? { ...r, brood: "odd" as const, now: false } : r)) });
    expect(screen.getAllByTestId("runs-years").map((e) => e.textContent)).toEqual(["Odd years only"]);
    expect(within(button("PK")).getByTestId("runs-years")).toBeTruthy();
  });
  it("the key names every season in the table, and the day line is named", () => {
    draw();
    expect(screen.getByTestId("runs-key").textContent).toBe("earlyspringearly summersummerfalllatewinterno season givenThe line marks Sep 13–17");
  });
  it("a month cell is split by the seasons in it, in their colours (Chinook in August: spring, summer, fall, other)", () => {
    draw();
    const august = within(button("CH")).getByTestId("runs-cell-7");
    expect(Array.from(august.children).map((c) => (c as HTMLElement).style.backgroundColor)).toEqual(
      ["spring", "summer", "fall", "other"].map((s) => rgb(LIGHT.runSeason[s as "spring"])));
    // January holds none of this fish's runs: an empty cell, no stripe
    expect(within(button("CH")).getByTestId("runs-cell-0").children.length).toBe(0);
  });
  it("a fish is a button: a tap opens its lanes under it, a second tap closes them; another fish is not touched", () => {
    draw();
    expect([button("CO").getAttribute("aria-expanded"), screen.queryByTestId("runs-lanes")]).toEqual(["false", null]);
    fireEvent.click(button("CO"));
    expect(button("CO").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("runs-lane-other").textContent).toBe("RunComing in from the sea, or counted here · Passing throughJFMAMJJASOND"
      + "Enters fresh water Sep 11 – Oct 11, peak Sep 27Enters fresh water Sep 11 – Oct 12, peak Sep 20Enters fresh water Sep 19 – Oct 21, peak Oct 11This water is about 80 km from the sea. Fish get here later."
      + "Lillooet · Passes through hereNo countsFraser Canyon · Spawns in this watershedNo countsLower Thompson · Passes through hereNo counts"
      + "South Thompson · Passes through hereNo countsNorth Thompson · Passes through hereNo countsInterior Fraser · Passes through hereNo counts"
      + "Lower Fraser · Passes through hereNo counts");
    fireEvent.click(button("CH"));
    expect(screen.getAllByTestId("runs-lanes").length).toBe(2);
    fireEvent.click(button("CO"));
    expect([button("CO").getAttribute("aria-expanded"), button("CH").getAttribute("aria-expanded"), screen.getAllByTestId("runs-lanes").length])
      .toEqual(["false", "true", 1]);
  });
  it("(T1861) far from the sea, an opened run dated at the sea says beside its dates that fish get here later", () => {
    draw({ ...fraserHope(), km: RUN_WORDS.later(650) });
    fireEvent.click(button("CO"));
    expect(screen.getAllByTestId("runs-later").map((e) => e.textContent)).toEqual(["This water is about 650 km from the sea. Fish get here later."]);
  });
  it("an opened fish names each season beside its bar with its dates in words", () => {
    draw();
    fireEvent.click(button("SK"));
    const lanes = within(screen.getByTestId("runs-lanes"));
    expect(["early", "early summer", "summer", "late", "other"].map((s) => within(lanes.getByTestId(`runs-lane-${s}`)).getAllByText(/./)[0]!.textContent))
      .toEqual(["Early", "Early summer", "Summer", "Late", "Other"]);
    expect(lanes.getByTestId("runs-lane-early").textContent).toBe("EarlyPassing throughJFMAMJJASONDEnters fresh water Jun 30 – Jul 24, peak Jul 10This water is about 80 km from the sea. Fish get here later."
      + "Takla-Trembleur-Early Stuart (cyclic) · Passes through hereNo counts");
  });
  it("DFO counts show as the run rows showed them, and a run without counts says so", () => {
    draw(englishmanRiver());
    fireEvent.click(button("CH"));
    expect(screen.getByTestId("runs-counts").textContent).toBe("Total spawners2014–2025Latest count 313 (2025)Recent counts are lower than the years before"
      + "Adult spawners2014–2025Latest count 306 (2025)Recent counts are lower than the years before");
    cleanup();
    draw(englishmanRiver());
    fireEvent.click(button("CM"));
    expect(screen.getByTestId("runs-no-counts").textContent).toBe("No counts");
  });
  it("READABLE: no text is under the app's small size, and the month letters are at least 12 px", () => {
    draw();
    fireEvent.click(button("CH"));
    const sizes = Array.from(document.querySelectorAll<HTMLElement>("[dir=auto]")).map((e) => parseFloat(e.style.fontSize));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(TYPE.small.fontSize);
    expect(Math.min(...Array.from(screen.getByTestId("runs-months").querySelectorAll<HTMLElement>("[dir=auto]")).map((e) => parseFloat(e.style.fontSize))))
      .toBeGreaterThanOrEqual(12);
    expect(screen.getByTestId("runs-months").children.length).toBe(12);
  });
});
