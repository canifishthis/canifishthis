import { describe, expect, it } from "vitest";
import { traceMapMode } from "./traceMap";

describe("traceMapMode (T1560, a dev switch for the proposal's pictures)", () => {
  it("is today unless the page says x or y", () => {
    expect(traceMapMode("")).toBe("today");
    expect(traceMapMode(undefined)).toBe("today");
    expect(traceMapMode("?traceMap=z")).toBe("today");
    expect(traceMapMode("?traceMap=x")).toBe("x");
    expect(traceMapMode("?gauge=08MF075&traceMap=y")).toBe("y");
  });
});
