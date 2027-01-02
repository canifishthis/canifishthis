/**
 * (T1822) The map key names the land the map always draws: the red hatching, the brown and the green, each with the map's own look.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { colour, landKeyColours } from "@app/map/colours";
import { KeyBody, landGroup } from "./KeyBody";
import { LIGHT } from "../theme";

afterEach(cleanup);

describe("the land key group", () => {
  it("names each kind of land whole, under one heading", () => {
    render(<KeyBody groups={[landGroup("light")]} palette={LIGHT} theme="light" />);
    expect(screen.getByTestId("map-key-card").textContent).toBe("LandParkIndigenous landNo entry or no fishingPermission needed");
    expect(screen.getByRole("heading").textContent).toBe("Land");
    expect(screen.getAllByTestId("legend-entry").length).toBe(4);
  });

  it.each(["light", "dark", "cvd"])("wears the map's own colours and hatches (%s)", (theme) => {
    const look = landKeyColours(theme);
    expect([look.park.colour, look.indigenous.colour, look.closed.colour, look.permit.colour]).toEqual(
      ["color.park.fill", "color.indigenous.fill", "color.status.closed", "color.status.restricted"].map((t) => colour(theme, t)));
    expect([look.park.hatch, look.indigenous.hatch, look.closed.hatch, look.permit.hatch]).toEqual(["none", "none", "double", "single"]);
    // each kind is told apart from the others: no two swatches share a colour
    expect(new Set(Object.values(look).map((l) => l.colour)).size).toBe(4);
  });
});
