/**
 * (T1302, T1401) The fish obstacles' key left the Layers sheet: it is one group in the Key card, one icon and one whole word per type.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { LIGHT } from "../theme";

afterEach(cleanup);

describe("the obstacle key group", () => {
  it("names every type whole, with one icon each", () => {
    render(<ObstacleKeyGroup palette={LIGHT} />);
    expect(screen.getByTestId("legend-obstacles").textContent).toBe("FallsCascadeCanyonFast waterCulvertDamOther");
    expect(screen.getAllByTestId(/^obstacle-icon-/).length).toBe(7);
  });
  it("(T2122) further out than the map draws any: one line that says to zoom in", () => {
    render(<ObstacleKeyGroup palette={LIGHT} far />);
    expect([screen.getByTestId("legend-obstacles").textContent, screen.getAllByTestId(/^obstacle-icon-/).length]).toEqual(["Fish obstacles: zoom in to see them", 1]);
  });
});
