/** (T2172) The small hatch chart on the Facts page is one button; the page behind it: months, groups, an insect's fold, and back. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { hatchesOf } from "@app/core";
import { LIGHT } from "../theme";
import { HatchCard } from "./HatchCard";
import { HatchPage } from "./HatchPage";

afterEach(cleanup);
const river = hatchesOf({ kind: "stream", item: "gnis:16880", spring: 6.5 })!, day = { month: 6, day: 12 };
const rows = () => [...document.querySelectorAll('[data-testid^="hatch-row-"]')].map((e) => e.getAttribute("data-testid")!.slice(10));

describe("the small chart", () => {
  it("is one button that says it all, with no button in it", () => {
    const open = vi.fn();
    render(<HatchCard hatches={river} day={day} palette={LIGHT} onOpen={open} />);
    const card = screen.getByRole("button", { name: "Insect hatches: 7 likely now. Salmonflies" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(card);
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("the hatch page", () => {
  const mount = () => { const back = vi.fn(); render(<HatchPage hatches={river} day={day} palette={LIGHT} onBack={back} />); return back; };
  it("opens on today's month; another month lists its own", () => {
    mount();
    expect(screen.getByTestId("hatch-heading").textContent).toBe("7 likely now");
    expect(screen.getByTestId("hatch-month-6").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("hatch-month-10"));
    expect(screen.getByTestId("hatch-heading").textContent).toBe("October: 1");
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
    const row = screen.getByRole("button", { name: "Green drakes, Some" });
    expect(screen.queryByTestId("hatch-about-drake")).toBeNull();
    fireEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("hatch-about-drake").textContent).toContain("Young found in 51 of 60 stream surveys");
  });
  it("back goes back", () => {
    const back = mount();
    fireEvent.click(screen.getByTestId("hatch-back"));
    expect(back).toHaveBeenCalledTimes(1);
  });
});
