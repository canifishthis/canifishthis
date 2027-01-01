/** (T2169) The app's own forecast beside the Province's: who is credited, and when a chart draws it. */
import { expect, it } from "vitest";
import { forecastDrawn, type RunChange, type SourceChange } from "@app/core";
import { changeView } from "./panel/change";

const TODAY = new Date(2027, 0, 1, 12), CREDIT = "the Province";
const change = { model: "x", issuedAt: null, base: 1, dir: "rise", days: [["2027-01-01", 1, 1], ["2027-01-02", 4, 4]],
                 peak: { day: "2027-01-02", ratio: 4, value: 4, back: null }, trough: { day: "2027-01-01", ratio: 1, value: 1, back: null } } as unknown as RunChange;
const given = (...models: string[]) => ({ ...change, models, lowWater: false, reach: Object.fromEntries(models.map((m) => [m, "2027-01-02"])) }) as unknown as SourceChange;
const credit = (c: SourceChange) => changeView([], TODAY, CREDIT, undefined, c).attribution;

it("the Province is credited for a change its models tell, and not for the app's own", () => {
  expect([credit(given("CLEVER", "COFFEE")), credit(given("RIFFLE"))]).toEqual([CREDIT, null]);
  expect(changeView([{ model: "RIFFLE", change }, { model: "CLEVER", change }], TODAY, CREDIT).attribution).toBe(CREDIT);
  expect(changeView([{ model: "RIFFLE", change }], TODAY, CREDIT).attribution).toBeNull();
  // a later forecast of the app's own, under another name
  expect(changeView([{ model: "EDDY", own: true }], TODAY, CREDIT, undefined, given("EDDY")).attribution).toBeNull();
});

it("a run that is not of the forecast in use is not listed: the block says what the one in use says", () => {
  const vm = changeView([{ model: "RIFFLE", change, own: true, aside: true }], TODAY, CREDIT, undefined, null, undefined, true);
  expect([vm.runs, vm.none, vm.attribution]).toEqual([[], "The app cannot tell from this gauge's forecast if the water will rise or fall now.", null]);
});

it("the app's own run is drawn by itself only once it is picked", () => {
  const own = [{ model: "RIFFLE", own: true as const }], both = [...own, { model: "CLEVER" }];
  expect([forecastDrawn(null, own), forecastDrawn(null, own, "RIFFLE"), forecastDrawn(null, both), forecastDrawn(false, own, "RIFFLE"), forecastDrawn(null, [{ model: "ELF" }])]).toEqual([false, true, true, false, false]);
});
