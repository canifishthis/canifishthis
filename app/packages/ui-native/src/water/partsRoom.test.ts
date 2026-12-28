/** T2026 — the open list of parts leaves an upright phone's map about a third of the window, and never its button out of view. */
import { expect, it } from "vitest";
import { BAR_BESIDE_LIST, BAR_REPORT, partsRoom } from "./partsRoom";

it("what is left for the map, by the window (the header takes 146 px)", () => {
  const at = (h: number) => { const area = h - 146, r = partsRoom(area, h); return [h, r.list, r.report, area - BAR_BESIDE_LIST - r.list - (r.report ? BAR_REPORT : 0)]; };
  expect([568, 640, 664, 750, 844, 932, 1180].map(at)).toEqual([
    [568, 96, false, 134], [640, 96, false, 206], [664, 105, false, 221], [750, 162, false, 250],
    [844, 177, true, 281], [932, 232, true, 314], [1180, 232, true, 562]]);
});
