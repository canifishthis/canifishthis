import { describe, expect, it } from "vitest";
import { pathPieces, soleModel } from "./changeChartLook";

describe("(T1509) the bold line after the last handover", () => {
  it("no handover: the bold line stays its combined colour", () => {
    expect(soleModel(["CLEVER", "COFFEE"], [])).toBeNull();
  });
  it("COFFEE stops: CLEVER is alone", () => {
    expect(soleModel(["CLEVER", "COFFEE"], [{ model: "COFFEE" }])).toBe("CLEVER");
  });
  it("two of three stop: the last one stands alone", () => {
    expect(soleModel(["CLEVER", "COFFEE", "ELF"], [{ model: "COFFEE" }, { model: "ELF" }])).toBe("CLEVER");
  });
  it("two models are left: still combined", () => {
    expect(soleModel(["CLEVER", "COFFEE", "ELF"], [{ model: "ELF" }])).toBeNull();
  });
  it("a model the app has no colour for gets no colour", () => {
    expect(soleModel(["CLEVER", "NEWMODEL"], [{ model: "CLEVER" }])).toBeNull();
  });
  it("the bold path is cut where it leaves a gap", () => {
    expect(pathPieces("M0,1 L2,3 M5,5 L6,6")).toEqual(["M0,1 L2,3 ", "M5,5 L6,6"]);
  });
});
