import { describe, expect, it } from "vitest";
import { flowLevelMode } from "./flowLevel";

describe("flowLevelMode (T1561 temporary switch)", () => {
  it("ships today and reads a|b|c from the query", () => {
    expect(flowLevelMode("")).toBe("today");
    expect(flowLevelMode("?flowLevel=x")).toBe("today");
    expect(flowLevelMode("?flowLevel=a")).toBe("a");
    expect(flowLevelMode("?x=1&flowLevel=b")).toBe("b");
    expect(flowLevelMode("?flowLevel=c")).toBe("c");
  });
});
