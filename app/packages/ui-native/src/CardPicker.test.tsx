/**
 * (T1938) THE WATER CARD'S PICKER: Flow | Level | Change as tabs over Now and the seven days in one row, and the chart's span
 * (`ChartControls`) drawn the same way. How wide they stand on a phone is `tools/card-picker-layout.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { horizonChips, type Horizon } from "@app/ui";
import { ROW_HORIZONS, bcNow, horizonChipLabel, horizonDateChip } from "@app/core";
import { CardPicker } from "./CardPicker";
import { ChartControls } from "./ChartControls";
import { LIGHT } from "./theme";

afterEach(cleanup);

const picker = (on: Horizon, quantity: "discharge" | "level" = "discharge") => {
  const onPick = vi.fn(), onQuantity = vi.fn();
  render(<CardPicker palette={LIGHT} chips={horizonChips(on)} horizon={on} quantity={quantity} onPick={onPick} onQuantity={onQuantity} />);
  return { onPick, onQuantity };
};
const kids = (id: string) => [...screen.getByTestId(id).children] as HTMLElement[];
const fill = (el: Element) => getComputedStyle(el.firstElementChild!).backgroundColor;

describe("<CardPicker>", () => {
  it("shows Now and every forecast day at once, by its date, with nothing to open first", () => {
    picker(0);
    expect(kids("panel-horizons-list").map((e) => [[...e.firstElementChild!.children].map((t) => t.textContent), e.getAttribute("aria-label")]))
      .toEqual(ROW_HORIZONS.map((d) => [d === 0 ? ["Now"] : horizonDateChip(d, bcNow()).split(" "), horizonChipLabel(d, d === 0, bcNow())]));
  });

  it("says which day is showing to a screen reader, and fills that day alone", () => {
    picker(7);
    const days = kids("panel-horizons-list");
    expect(days.map((e) => e.getAttribute("aria-pressed"))).toEqual([...Array(7).fill("false"), "true"]);
    expect(screen.getByLabelText(/, forecast 7 days ahead, showing$/)).toBe(days[7]);
    expect(new Set(days.slice(0, 7).map(fill)).size).toBe(1);
    expect(fill(days[7]!)).not.toBe(fill(days[0]!));
  });

  it("hands back the day that was tapped, Now included", () => {
    const { onPick } = picker(3);
    for (const id of ["panel-horizons-day-7", "panel-horizons-day-1", "panel-horizons-0"]) fireEvent.click(screen.getByTestId(id));
    expect(onPick.mock.calls).toEqual([[7], [1], [0]]);
  });

  it("the tabs say what is shown; Change holds no day, and Flow from it is Flow on Now", () => {
    const { onPick, onQuantity } = picker("change");
    expect(kids("card-show").filter((e) => e.getAttribute("role") === "radio").map((e) => [e.textContent, e.getAttribute("aria-checked")]))
      .toEqual([["Flow", "false"], ["Level", "false"], ["Change", "true"]]);
    expect(kids("panel-horizons-list").map((e) => e.getAttribute("aria-pressed"))).toEqual(Array(8).fill("false"));
    fireEvent.click(screen.getByTestId("card-show-discharge"));
    expect([onPick.mock.calls, onQuantity.mock.calls]).toEqual([[[0]], []]);
  });

  it("a card that cannot switch what it shows draws the days alone", () => {
    render(<CardPicker palette={LIGHT} chips={horizonChips(0)} horizon={0} onPick={() => {}} />);
    expect([screen.queryByTestId("card-show"), kids("panel-horizons-list").length]).toEqual([null, 8]);
  });
});

describe("<ChartControls> wears the same look", () => {
  const options = [["72h", "72 h", "Last 72 hours"], ["week", "1 week"], ["year", "Year"]] as const;
  it("a time is a row of cells, the chosen one filled; a press hands back its id", () => {
    const onPick = vi.fn();
    render(<ChartControls palette={LIGHT} look="cells" value="72h" options={options} onPick={onPick} label="Time" testID="chart-span" />);
    const cells = kids("chart-span");
    expect(cells.map((e) => [e.textContent, e.getAttribute("aria-label"), e.getAttribute("aria-checked")]))
      .toEqual([["72 h", "Last 72 hours", "true"], ["1 week", "1 week", "false"], ["Year", "Year", "false"]]);
    expect([fill(cells[0]!) === fill(cells[1]!), fill(cells[1]!) === fill(cells[2]!)]).toEqual([false, true]);
    fireEvent.click(cells[2]!);
    expect(onPick.mock.calls).toEqual([["year"]]);
  });
  it("one choice is not a choice: nothing is drawn", () => {
    render(<ChartControls palette={LIGHT} look="tabs" value="level" options={[["level", "Level"]]} onPick={() => {}} label="Show" testID="chart-quantity" />);
    expect(screen.queryByTestId("chart-quantity")).toBeNull();
  });
});
