/** (T1152) The region pages' names: whole strings. */
import { expect, it } from "vitest";
import { regionPageName } from "./regionPages";

it("(T1152) names every region page, number first; Region 7's page holds both halves", () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(regionPageName)).toEqual([
    "Region 1 Vancouver Island", "Region 2 Lower Mainland", "Region 3 Thompson-Nicola", "Region 4 Kootenay", "Region 5 Cariboo",
    "Region 6 Skeena", "Region 7 Omineca and Peace", "Region 8 Okanagan"]);
  expect(() => regionPageName(9)).toThrow("no region page 9");
});
