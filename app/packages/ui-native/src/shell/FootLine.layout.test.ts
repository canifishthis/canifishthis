/**
 * (T1399) THE PICKER AND THE KEY CHIP ARE ONE LINE on a 360 and a 390 px phone. jsdom has no layout, so this is the line's arithmetic from
 * the constants the parts are built from, with a generous width for a word (0.62 em a letter: wider than the face): the room the cells have
 * (the window, less the line's left edge and the © room kept at the right), against the picker, the 6 px gap and the Key chip.
 * Why it wrapped at 390: the © room (60 px) leaves 314; the picker (4 x 10 px side padding) was about 230 and the chip (three colour bars) about
 * 110, so 346 did not fit. The Conditions picker is now `tight` (6 px padding) and the chip has no bars on a phone (`compact`).
 * At 320 the cells may wrap (the chip to its own row): said here too, so a change that makes it worse is seen.
 */
import { describe, expect, it } from "vitest";
import { CONDITIONS_PICKER, MAP_KEY } from "@app/core";
import { MAP_GEOMETRY } from "@app/map";
import { SEGMENT_MIN, SEGMENT_PAD, TIGHT_PAD } from "../CornerStrip";
import { CHIP_SAMPLE } from "./MapKey";
import { creditsRoom, FOOT_EDGE } from "./FootLine";

const EM = 0.62;
const word = (s: string, px: number) => Math.ceil(s.length * px * EM);
const room = (w: number) => w - FOOT_EDGE - creditsRoom();
/** a strip: 1 px edge each side, each segment its words (13 px) and side padding, at least `SEGMENT_MIN` */
const strip = (chips: readonly string[], pad: number) => 2 + chips.reduce((n, c) => n + Math.max(SEGMENT_MIN, word(c, 13) + 2 * pad), 0);
/** the chip: 1 px edge, 10 px padding, the bars (6 px gap each), "Key" (14 px) and the 16 px chevron */
const chip = (bars: number) => 2 + 20 + bars * (CHIP_SAMPLE + 6) + word(MAP_KEY.chip.word, 14) + 16;
const GAP = 6;

describe("the foot line's picker and Key chip", () => {
  const chips = CONDITIONS_PICKER.options.map((o) => o.chip);
  it("the © room is what the line keeps at the right: 60 px", () => {
    expect(creditsRoom()).toBe(MAP_GEOMETRY.right + MAP_GEOMETRY.target);
  });
  it("Conditions: Flow | Level | Temp | Change and the chip fit ONE line at 360 and 390 (tight picker, no bars)", () => {
    const need = strip(chips, TIGHT_PAD) + GAP + chip(0);
    expect([need <= room(360), need <= room(390)]).toEqual([true, true]);
  });
  it("it was too wide before: the 10 px picker with the three bars did not fit even 390", () => {
    expect(strip(chips, SEGMENT_PAD) + GAP + chip(3) > room(390)).toBe(true);
  });
  it("at 320 it cannot fit, so the line wraps (the chip to its own row); it is never cut", () => {
    expect(strip(chips, TIGHT_PAD) + GAP + chip(0) > room(320)).toBe(true);
    expect(strip(chips, TIGHT_PAD) <= room(320)).toBe(true);
  });
  it("Rules (Game fish | Salmon) and Info (Runs | Depth) with the chip fit one line at 360 and 390", () => {
    for (const c of [["Game fish", "Salmon"], ["Runs", "Depth"]]) {
      const need = strip(c, SEGMENT_PAD) + GAP + chip(0);
      expect([need <= room(360), need <= room(390)]).toEqual([true, true]);
    }
  });
});
