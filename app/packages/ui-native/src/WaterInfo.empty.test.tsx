/**
 * (T1189 review P2-3) A card's Info body with NO SPECIES CHOSEN (or no sheet to draw) says so in words: the "Fish runs here"
 * heading never stands over nothing. The wording is a PROPOSAL (`RUN_WORDS.noSpeciesChosen`).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RUN_WORDS } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, SectionId } from "@app/data";
import { WaterInfo } from "./WaterViews";
import { LIGHT } from "./theme";

afterEach(cleanup);

describe("(T1189) the Info body when there is no sheet to draw", () => {
  it("no species chosen: the heading is followed by the plain line, never by nothing", async () => {
    const runs = { facts: {} as never, problem: null, loading: false, chosen: [], pentad: 58 } as never;
    render(<WaterInfo source={makeFixtureSource()} item={"gnis:8634" as ItemId} tapSid={"15" as SectionId} palette={LIGHT}
                      runs={runs} offered />);
    expect(await screen.findByText(RUN_WORDS.sheetTitle)).toBeTruthy();
    expect(screen.getByTestId("info-no-species").textContent).toBe(RUN_WORDS.noSpeciesChosen);
    expect(RUN_WORDS.noSpeciesChosen).toBe("No species is chosen, so no runs are listed here. Choose a species on the Info map.");
  });
});
