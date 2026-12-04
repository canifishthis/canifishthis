/** (T1401) THE KEY'S PARTS: a fixed 24 swatch cell, wrapping words at LEGEND_TEXT, the map's swatch sizes. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LegendRow, MarkSwatch, Swatch, SWATCH_CELL } from "./Legend";
import { LEGEND_TEXT } from "./type";
import { LIGHT } from "./theme";

afterEach(cleanup);
const size = (id: string) => { const c = getComputedStyle(screen.getByTestId(id)); return [c.width, c.height]; };

describe("(T1401) Legend parts", () => {
  it("a line swatch is 24 x 4, an area 16 x 16, a mark 14 (diamond 12 turned)", () => {
    render(<><Swatch kind="line" colour={LIGHT.ink} testID="l" /><Swatch kind="area" colour={LIGHT.ink} testID="a" />
      <MarkSwatch shape="square" colour={LIGHT.ink} testID="sq" /><MarkSwatch shape="ring" colour={LIGHT.ink} testID="rg" /><MarkSwatch shape="diamond" colour={LIGHT.ink} testID="d" /></>);
    expect(size("l")).toEqual(["24px", "4px"]); expect(size("a")).toEqual(["16px", "16px"]);
    expect(size("sq")).toEqual(["14px", "14px"]); expect(size("rg")).toEqual(["14px", "14px"]); expect(size("d")).toEqual(["12px", "12px"]);
    expect(getComputedStyle(screen.getByTestId("rg")).borderTopWidth).toBe("3px");
    expect(getComputedStyle(screen.getByTestId("d")).transform).not.toBe("none");
  });
  it("a row is a 24 px swatch cell then words at LEGEND_TEXT that wrap (no line limit)", () => {
    render(<LegendRow palette={LIGHT} testID="r" swatch={<Swatch kind="line" colour={LIGHT.ink} />}>Very low flow for the season</LegendRow>);
    const words = screen.getByText("Very low flow for the season");
    expect(getComputedStyle(words).fontSize).toBe(`${LEGEND_TEXT}px`);
    expect(getComputedStyle(words).webkitLineClamp || "").toBe("");
    expect(getComputedStyle(words).overflow).not.toBe("hidden");
    expect(getComputedStyle(screen.getByTestId("r").firstElementChild!).width).toBe(`${SWATCH_CELL}px`);
  });
});
