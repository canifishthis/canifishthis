/**
 * How the app writes a quantity.
 *
 * These are three lines each and they still earn a test, because the failure they exist to
 * prevent is silent: the Layers sheet wrote "60,648 reaches" and the search header wrote
 * "19699 named waters" on the same build, from two helpers nobody had noticed were two.
 */
import { describe, expect, it } from "vitest";
import { count, hex2, kmText, plural } from "./format";

describe("(T620 G25) counts do not follow the device's language", () => {
  it("groups with commas whatever the locale says", () => {
    const was = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function () { return String(this).replace(/\B(?=(\d{3})+(?!\d))/g, " "); };   // a French-Canadian phone
    try {
      expect(count(60648, "reaches")).toBe("60,648 reaches");
      expect(plural(1234, "stretch", "stretches")).toBe("1,234 stretches");
      expect([count(999, "x"), count(1000, "x"), count(1234567, "x")]).toEqual(["999 x", "1,000 x", "1,234,567 x"]);
      expect([kmText(1375), kmText(16.14)]).toEqual(["1,375", "16.1"]);
    } finally { Number.prototype.toLocaleString = was; }
  });
});

describe("count", () => {
  it("groups digits, the way every other figure in the app does", () => {
    expect(count(19699, "named waters")).toBe("19,699 named waters");
    expect(count(60648, "reaches")).toBe("60,648 reaches");
  });

  it("returns undefined for a count we do not have, never a zero", () => {
    expect(count(undefined, "reaches")).toBeUndefined();
    expect(count(null, "reaches")).toBeUndefined();
  });

  it("passes a real zero through, because that IS an answer", () => {
    expect(count(0, "written rules")).toBe("0 written rules");
  });
});

describe("plural", () => {
  it("picks the form by the number", () => {
    expect(plural(1, "stretch", "stretches")).toBe("1 stretch");
    expect(plural(6, "stretch", "stretches")).toBe("6 stretches");
    expect(plural(0, "stretch", "stretches")).toBe("0 stretches");
  });

  it("groups digits too — the Fraser has 201 of them", () => {
    expect(plural(1201, "stretch", "stretches")).toBe("1,201 stretches");
  });
});

describe("kmText: a km as the cards say it, in the data's 0.1 km steps", () => {
  it.each([[16.14, "16.1"], [16.15, "16.2"], [1375, "1,375"], [0.4, "0.4"], [5, "5"], [0, "0"], [1375.04, "1,375"]])("%s -> %s", (km, want) => {
    expect(kmText(km)).toBe(want);
  });
});

describe("hex2: a byte as two hex digits", () => {
  it("pads, never trims", () => {
    expect([0, 10, 15, 16, 255].map(hex2)).toEqual(["00", "0a", "0f", "10", "ff"]);
  });
});
