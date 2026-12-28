/**
 * (T2040) THE NUMBER ON THE BELL AND THE "!" ON THE REFRESH BUTTON FIT THEIR CIRCLES AT ANY TEXT SIZE: the circle grows with its
 * words, to the cap the words stop at. At the largest text the number was 24 px in a 16 px circle, and could not be read.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Dimensions } from "react-native";
import type { SyncVM } from "@app/core";
import { BellGlyph, SyncGlyph } from "./barParts";
import { LABEL_SCALE, TYPE } from "./type";
import { LIGHT } from "./theme";

const caps = vi.hoisted(() => [] as unknown[]);
vi.mock("./Text", async (real) => {
  const { Text } = await real<typeof import("./Text")>();
  return { Text: (p: Parameters<typeof Text>[0]) => { caps.push(p.maxFontSizeMultiplier); return <Text {...p} />; } };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); caps.length = 0; });

const FAILED = { kind: "error", label: "", hint: "" } as unknown as SyncVM;
/** the circle's place and size, as drawn at text size `scale` */
const drawn = (id: string, scale: number) => {
  const now = Dimensions.get("window");
  vi.spyOn(Dimensions, "get").mockReturnValue({ ...now, fontScale: scale });
  render(<><BellGlyph palette={LIGHT} count={1} /><SyncGlyph palette={LIGHT} sync={FAILED} /></>);
  const { top, right, minWidth, height } = getComputedStyle(screen.getByTestId(id));
  cleanup();
  return { top, right, minWidth, height };
};

describe("(T2040) the marks on the bell and the refresh button", () => {
  it("at text size 1 they are as they were", () => {
    expect(drawn("inseason-count", 1)).toEqual({ top: "-7px", right: "-9px", minWidth: "16px", height: "16px" });
    expect(drawn("sync-error", 1)).toEqual({ top: "-4px", right: "-6px", minWidth: "15px", height: "15px" });
  });
  it("at the largest text the circle is larger round the same middle, and holds the line of its words", () => {
    const bell = drawn("inseason-count", 2), sync = drawn("sync-error", 2);
    expect(bell).toEqual({ top: "-9.5px", right: "-11.5px", minWidth: "21px", height: "21px" });
    expect(sync).toEqual({ top: "-6.5px", right: "-8.5px", minWidth: "20px", height: "20px" });
    const line = TYPE.metaBoldSmall.lineHeight * LABEL_SCALE;
    expect([parseFloat(bell.height) >= line, parseFloat(sync.height) >= line]).toEqual([true, true]);
  });
  it("the words stop growing where the circle does", () => {
    drawn("inseason-count", 2);
    expect(caps).toEqual([LABEL_SCALE, LABEL_SCALE]);
  });
});
