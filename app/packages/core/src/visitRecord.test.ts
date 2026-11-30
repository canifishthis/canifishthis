import { describe, expect, it } from "vitest";
import { recordOfOtherDay } from "./visitRecord";
import { leadUpDays } from "./day";

const AT = Date.UTC(2026, 10, 28, 14, 30);
const week = (at: number) => leadUpDays(at).map((date) => ({ date }));

describe("recordOfOtherDay", () => {
  it("is null for a record read for the visit's own day, or one that says nothing", () => {
    expect(recordOfOtherDay({ visitedAt: AT, leadUp: { weather: week(AT) } })).toBeNull();
    expect(recordOfOtherDay({ visitedAt: AT, weather: { at: "2026-11-28T07:00" } })).toBeNull();
    expect(recordOfOtherDay({ visitedAt: AT, weather: null, leadUp: null })).toBeNull();
  });
  it("names the day the record was read for when the visit moved to another", () => {
    expect(recordOfOtherDay({ visitedAt: AT - 86_400_000 * 2, leadUp: { weather: week(AT) } })).toBe("2026-11-28");
    expect(recordOfOtherDay({ visitedAt: AT - 86_400_000, weather: { at: "2026-11-28T07:00" } })).toBe("2026-11-28");
  });
});
