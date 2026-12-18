/** (T1206) The week's coarser days, said under the chart. */
import { describe, expect, it } from "vitest";
import type { Series } from "@app/data";
import { coarseNoteOf } from "./stationChart";

describe("coarseNoteOf", () => {
  const week = { at: ["2026-12-14T20:00:00Z", "2026-12-16T08:00:00Z"], fineFrom: 1 } as unknown as Series;
  it("names the B.C. day the 30-minute readings start", () => {
    expect(coarseNoteOf(week)).toBe("Before 16 Dec the line shows one average a day.");
  });
  it("is null on a series of one step", () => {
    expect(coarseNoteOf({ ...week, fineFrom: undefined })).toBeNull();
    expect(coarseNoteOf(null)).toBeNull();
  });
  it("says the whole line is daily when there are no 30-minute readings", () => {
    expect(coarseNoteOf({ ...week, fineFrom: 2 })).toBe("The line shows one average a day.");
  });
});
