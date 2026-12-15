/**
 * (T1401, T1364 part 2) THE ACCESS MARKS' ICONS as pixels: solid, 26 px high, no box, the dock ink with a paper edge about
 * 2.5 px, brown with a "?" disc when they may be private, a cluster's icons side by side in one group.
 */
import { describe, expect, it } from "vitest";
import { ACCESS_ICONS, accessImageName } from "@app/core";
import { ACCESS_COMBOS, EDGE, ICON_H, accessGroupSize, accessIconImage, accessImages, flatten } from "./access-icons";
import { accessKeyIcon } from "./access-pngs";
import { colour } from "./chrome";

const INK = colour("light", "color.info.mark"), BROWN = colour("light", "color.ui.maybe-private"), PAPER = colour("light", "color.outside");
/** the pixel at CSS (x, y) of an image, [r, g, b, a] */
const at = (im: { width: number; data: Uint8Array; pixelRatio: number }, x: number, y: number) => {
  const o = (Math.round(y * im.pixelRatio) * im.width + Math.round(x * im.pixelRatio)) * 4;
  return [im.data[o]!, im.data[o + 1]!, im.data[o + 2]!, im.data[o + 3]!];
};
const hex = (c: number[]) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;

describe("the path reader", () => {
  it("flattens lines, relative moves and arcs; a circle drawn by two arcs is round", () => {
    expect(flatten("M0 0L10 0 10 10z")).toHaveLength(1);
    const c = flatten("M10 0a10 10 0 1 0 0 20 10 10 0 1 0 0-20z")[0]!;
    for (const [x, y] of c) expect(Math.hypot(x - 10, y - 10)).toBeCloseTo(10, 5);
  });
  it("refuses a command it does not know, never a quietly wrong picture", () => {
    expect(() => flatten("M0 0X1 1")).toThrow(/command X/);
  });
});

describe("one icon", () => {
  it("is solid ink with a paper edge, nothing round it", () => {
    const im = accessIconImage(["camp"], false, INK, BROWN, PAPER);
    const { width, height } = accessGroupSize(["camp"], false);
    expect([im.width, im.height]).toEqual([width * im.pixelRatio, height * im.pixelRatio]);
    const pad = (height - ICON_H) / 2;
    expect(hex(at(im, width / 2, pad + 22))).toBe(INK.toUpperCase());          // inside the tent's foot: solid ink
    expect(at(im, width / 2, pad + 22)[3]).toBe(255);
    expect(hex(at(im, width / 2, pad + 25.5))).toBe(PAPER.toUpperCase());       // under the tent's foot (it ends at 24.4): the paper edge
    expect(at(im, width / 2, pad + 25.5)[3]).toBe(255);
    expect(at(im, width / 2, pad + 24.4 + EDGE + 1)[3]).toBe(0);  // past the edge: clear
    expect(at(im, 0.5, 0.5)[3]).toBe(0);                          // the corner: clear (no box)
  });

  it("an anchor is wider than tall (its own proportions), a sailboat and a tent are square", () => {
    expect(accessGroupSize(["sail"], false).group).toBe(ICON_H);
    expect(accessGroupSize(["camp"], false).group).toBe(ICON_H);
    expect(accessGroupSize(["anchor"], false).group).toBeCloseTo((576 / 512) * ICON_H);
  });
});

describe("a possibly private icon", () => {
  const im = accessIconImage(["sail"], true, INK, BROWN, PAPER);
  const { width, height } = accessGroupSize(["sail"], true);
  const pad = (height - ICON_H) / 2;
  it("is the icon in brown, not ink", () => {
    expect(hex(at(im, width / 2 + 2, pad + 22))).toBe(BROWN.toUpperCase());
  });
  it("wears a brown disc with a paper \"?\" at its top right: shape, not colour alone", () => {
    const cx = (width + ICON_H) / 2 - 1, cy = pad + 1;
    expect(hex(at(im, cx + 5, cy + 1))).toBe(BROWN.toUpperCase());               // the disc, off the "?"
    let paper = 0;
    for (let y = cy - 4; y <= cy + 5; y += 0.34) for (let x = cx - 3; x <= cx + 3; x += 0.34) if (hex(at(im, x, y)) === PAPER && at(im, x, y)[3] === 255) paper++;
    expect(paper).toBeGreaterThan(40);                             // the "?" is drawn in paper
  });
});

describe("a cluster", () => {
  it("is its kinds' icons side by side in one group, the canvas as wide as they are (no box)", () => {
    const one = accessGroupSize(["sail"], false), all = accessGroupSize([...ACCESS_ICONS], false);
    expect(all.group).toBeCloseTo(ICON_H + (576 / 512) * ICON_H + ICON_H + 2 * 3);
    expect(all.height).toBe(one.height);
  });
  it("every combination exists once, plain and brown, in every theme", () => {
    expect(ACCESS_COMBOS).toHaveLength(7);
    for (const theme of ["light", "dark", "cvd"]) {
      const ids = accessImages(theme).map((g) => g.id);
      expect(ids).toHaveLength(14);
      expect(new Set(ids).size).toBe(14);
      for (const icons of ACCESS_COMBOS) for (const maybe of [false, true]) expect(ids).toContain(accessImageName(icons, maybe));
    }
  });
  it("the key's picture is the map's: the same pixels, as a PNG, at the map's CSS size", () => {
    const k = accessKeyIcon("light", ["sail", "camp"], false);
    const m = accessImages("light").find((g) => g.id === "access-sc")!;
    expect([k.width, k.height]).toEqual([m.width / m.pixelRatio, m.height / m.pixelRatio]);
    expect(k.uri.startsWith("data:image/png;base64,")).toBe(true);
  });
  it("the dock ink and the paper are the theme's tokens (dark paints light icons on a dark edge)", () => {
    const m = accessImages("dark").find((g) => g.id === "access-c")!;
    const { width, height } = accessGroupSize(["camp"], false);
    expect(hex(at(m, width / 2, (height - ICON_H) / 2 + 22))).toBe(colour("dark", "color.info.mark").toUpperCase());
  });
});
