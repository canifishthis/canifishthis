/** (T1119) The key group of the browse map's launches, marinas and piers: three whole words, an icon each. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LIGHT } from "../theme";
import { LaunchKeyGroup } from "./LaunchKey";

afterEach(cleanup);

describe("the launch key group", () => {
  it("names each mark whole, with one icon each", () => {
    render(<LaunchKeyGroup palette={LIGHT} theme="light" />);
    expect(screen.getAllByTestId("legend-row-item").map((r) => r.textContent)).toEqual(["Boat launch", "Marina or pier", "May be private"]);
    expect(screen.getAllByTestId(/^launch-icon-/).length).toBe(3);
  });
});
