// @vitest-environment jsdom
/** (T2118) The release's "much smaller than its gauge's river" sentence stands under every number of that gauge a visit shows. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { spotFromSharedLink, visitSpot } from "@app/data/spots";
import { paletteFor } from "../theme";
import { WaterRecord } from "./Record";

afterEach(cleanup);
const SMALL = "Much smaller than its gauge's river.";

// MUTATION: the sentence drawn beside the estimate alone -> a friend's visit on a small creek shows the big river's flow with no word
it("a visit at a spot from a share link: under a plain reading, and where only the day's flow is known", () => {
  const at = Date.now() - 3 * 86_400_000;
  const s = spotFromSharedLink({ lat: 50, lon: -122, name: "Creek", note: "", date: "", station: "08MG005", smallWater: true,
                                 visits: [{ at, rating: 4, clarity: null, notes: "" }] }, Date.now(), undefined, SMALL);
  const visit = visitSpot(s, s.visits[0]!.id);
  render(<WaterRecord spot={visit} palette={paletteFor("light")} />);
  expect(screen.getByTestId("spot-gauges-flow")).toBeTruthy();
  expect(screen.getByTestId("spot-small-water").textContent).toBe(SMALL);
  cleanup();
  render(<WaterRecord palette={paletteFor("light")} spot={{ ...visit, visitedAt: Date.now(), createdAt: Date.now(),
    reading: { station: "08MG005", discharge: 42.7, level: null, percentile: null, at: new Date().toISOString(), parameter: "discharge" } }} />);
  expect(screen.queryByTestId("spot-gauges-flow")).toBeNull();
  expect(screen.getByTestId("spot-small-water").textContent).toBe(SMALL);
  // logged with no signal: no reading, and the refresh fills the day's flow from that gauge later
  const none = { ...visit, visitedAt: Date.now(), createdAt: Date.now(), reading: { station: "08MG005", discharge: null, level: null, percentile: null, at: null } };
  cleanup();
  render(<WaterRecord palette={paletteFor("light")} spot={none} />);
  expect(screen.queryByTestId("spot-small-water")).toBeNull();
  for (const more of [{}, { panelDay: { state: "pending", date: "2026-12-01", members: { areaKm2: 1, members: [] } } }]) {
    cleanup();
    render(<WaterRecord palette={paletteFor("light")} spot={{ ...none, ...more, dayFlow: { state: "filled", station: "08MG005", date: "2026-12-01", discharge: 42.7, percentile: null, place: null, source: "feed", filledAt: 0 } } as never} />);
    expect(screen.getByTestId("spot-small-water").textContent).toBe(SMALL);
  }
});
