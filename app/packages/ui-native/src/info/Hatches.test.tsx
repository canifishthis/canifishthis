/** (T2172) The hatch page behind its Facts tile: months, groups and an insect's fold. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { hatchesOf } from "@app/core";
import { LIGHT } from "../theme";
import { HatchBody } from "./HatchBody";

afterEach(cleanup);
const river = hatchesOf({ kind: "stream", item: "gnis:16880", spring: 6.5 })!, day = { month: 6, day: 12 };
const rows = () => [...document.querySelectorAll('[data-testid^="hatch-row-"]')].map((e) => e.getAttribute("data-testid")!.slice(10));

describe("the hatch page", () => {
  const mount = () => { render(<HatchBody hatches={river} day={day} palette={LIGHT} />); };
  it("opens on today's month; another month lists its own", () => {
    mount();
    expect(screen.getByTestId("hatch-heading").textContent).toBe("7 likely now");
    expect(screen.getByTestId("hatch-month-6").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("hatch-month-10"));
    expect(screen.getByTestId("hatch-heading").textContent).toBe("October: 2");
    expect(rows()[0]).toBe("bwo");
  });
  it("a group alone, then all again", () => {
    mount();
    const all = rows().length;
    fireEvent.click(screen.getByTestId("hatch-group-stonefly"));
    expect(rows().sort()).toEqual(["golden", "sally", "salmonfly"]);
    fireEvent.click(screen.getByTestId("hatch-group-stonefly"));
    expect(rows()).toHaveLength(all);
  });
  it("an insect opens in place, and a screen reader hears its state", () => {
    mount();
    const row = screen.getByRole("button", { name: "Green drakes, Some, Jun–Aug" });
    expect(screen.queryByTestId("hatch-about-drake")).toBeNull();
    fireEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("hatch-about-drake").textContent).toContain("Young found in 51 of 60 stream surveys");
  });
});
