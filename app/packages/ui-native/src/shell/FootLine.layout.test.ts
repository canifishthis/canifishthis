/**
 * (T1401) THE PICKER AND THE KEY CHIP ARE ONE LINE on a 360 and a 390 px phone. jsdom has no layout, so this is the line's arithmetic from
 * the constants the parts are built from, with a generous width for a word (0.62 em a letter: wider than the face): the room the cells have
 * (the window, less the line's left edge and the © room kept at the right), against the picker, the 6 px gap and the Key chip.
 * Why it wrapped at 390: the © room (60 px) leaves 314; the picker (4 x 10 px side padding) was about 230 and the chip (three colour bars) about
 * 110, so 346 did not fit. The Conditions picker is now `tight` (6 px padding).
 * (T1408, owner 2026-12-04) THE CHIP IS A 44 PX SQUARE of three coloured bars and no word, the same on every tab, and the cells' least width is 44
 * (it was 46): so the picker and the chip now fit ONE line at 320 too (measured on web: picker 193.8 + 6 + 44 = 243.8 of 244).
 */
import { describe, expect, it } from "vitest";
import { CONDITIONS_PICKER } from "@app/core";
import { MAP_GEOMETRY } from "@app/map";
import { SEGMENT_MIN, SEGMENT_PAD } from "../CornerStrip";
import { KEY_TARGET } from "./MapKey";
import { creditsRoom, FOOT_EDGE } from "./FootLine";

const EM = 0.62;
const word = (s: string, px: number) => Math.ceil(s.length * px * EM);
const room = (w: number) => w - FOOT_EDGE - creditsRoom();
/** a strip: 1 px edge each side, each segment its words (13 px) and side padding, at least `SEGMENT_MIN` */
const strip = (chips: readonly string[], pad: number) => 2 + chips.reduce((n, c) => n + Math.max(SEGMENT_MIN, word(c, 13) + 2 * pad), 0);
/** (T1408) the chip: three bars and no word, a 44 px square (`KEY_TARGET`) */
const chip = () => KEY_TARGET;
const GAP = 6;

describe("the foot line's picker and Key chip", () => {
  const chips = CONDITIONS_PICKER.options.map((o) => o.chip);
  it("the © room is what the line keeps at the right: 60 px", () => {
    expect(creditsRoom()).toBe(MAP_GEOMETRY.right + MAP_GEOMETRY.target);
  });
  it("Conditions: Flow | Level | Temp | Change and the chip fit ONE line at 320, 360 and 390 (tight picker, 44 px chip)", () => {
    // measured on web (not estimated: the 0.62 em guess is wide): Flow, Level and Temp sit at the 44 px least, Change is 57.8 px, plus the strip's edge
    const need = 2 + 44 + 44 + 44 + 58 + GAP + chip();
    expect(chips.length).toBe(4);
    expect([need <= room(320), need <= room(360), need <= room(390)]).toEqual([true, true, true]);
  });
  it("no cell is narrower than 44 px, and the chip is a 44 px square", () => {
    expect([SEGMENT_MIN, KEY_TARGET]).toEqual([44, 44]);
  });
  it("Rules (Game fish | Salmon) and Info (Runs | Depth) with the chip fit one line at 360 and 390", () => {
    for (const c of [["Game fish", "Salmon"], ["Runs", "Depth"]]) {
      const need = strip(c, SEGMENT_PAD) + GAP + chip();
      expect([need <= room(360), need <= room(390)]).toEqual([true, true]);
    }
  });
});
