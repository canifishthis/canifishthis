import { describe, expect, it } from "vitest";
import { gaugeCardMode } from "./gaugeCard";

describe("gaugeCardMode (T1560, a dev switch for the proposal's pictures)", () => {
  it("is today unless the page says a or b", () => {
    expect(gaugeCardMode("")).toBe("today");
    expect(gaugeCardMode(undefined)).toBe("today");
    expect(gaugeCardMode("?gauge=08MF075")).toBe("today");
    expect(gaugeCardMode("?gaugeCard=c")).toBe("today");
    expect(gaugeCardMode("?gaugeCard=a")).toBe("a");
    expect(gaugeCardMode("?gauge=08MF075&gaugeCard=b")).toBe("b");
  });
});
