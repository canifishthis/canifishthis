/**
 * (T1401) THE PICKER AND THE KEY CHIP ARE ONE LINE on a 360 and a 390 px phone. jsdom has no layout, so this is the line's arithmetic from
 * the constants the parts are built from, with a generous width for a word (0.62 em a letter: wider than the face): the room the cells have
 * (the window, less the line's left edge and the © room kept at the right), against the picker, the 6 px gap and the Key chip.
 * Why it wrapped at 390: the © room (60 px) leaves 314; the picker (4 x 10 px side padding) was about 230 and the chip (three colour bars) about
 * 110, so 346 did not fit. The Conditions picker is now `tight`.
 * (T1408, owner 2026-12-04) THE CHIP IS A 44 PX SQUARE of three coloured bars and no word, the same on every tab, and the cells' least width is 44
 * (it was 46) and the Conditions picker's tight padding is 4: with the real face (Archivo) the picker is about 191 px, so with the chip and a 6 px gap it fits the
 * 244 px room at 320 (laid out in Chrome by `tools/system-text-labels.test.ts`, which also pins the wrap at 1.15x and 1.3x).
 */
import { describe, expect, it } from "vitest";
import { MAP_GEOMETRY } from "@app/map";
import { SEGMENT_MIN, SEGMENT_PAD } from "../CornerStrip";
import { KEY_TARGET } from "./MapKey";
import { creditsRoom, FOOT_EDGE } from "./FootLine";

const EM = 0.62;
const word = (s: string, px: number) => Math.ceil(s.length * px * EM);
const room = (w: number) => w - FOOT_EDGE - creditsRoom();
/** a strip: 1 px edge each side, each segment its words (13 px) and side padding, at least `SEGMENT_MIN` */
const strip = (chips: readonly string[], pad: number) => 2 + chips.reduce((n, c) => n + Math.max(SEGMENT_MIN, word(c, 13) + 2 * pad), 0);
const GAP = 6;

describe("the foot line's picker and Key chip", () => {
  it("the © room is what the line keeps at the right: 60 px", () => {
    expect(creditsRoom()).toBe(MAP_GEOMETRY.right + MAP_GEOMETRY.target);
  });
  // (T1408 review) Conditions' fit at 320 / 360 / 390 and its wrap at 1.15x and 1.3x are measured as laid out, with the real face, in
  // `tools/system-text-labels.test.ts` ("the Conditions line"); the 0.62 em guess here was not the face.
  it("no cell is narrower than 44 px, and the chip is a 44 px square", () => {
    expect([SEGMENT_MIN, KEY_TARGET]).toEqual([44, 44]);
  });
  it("Rules (Game fish | Salmon) and Info (Runs | Depth) with the chip fit one line at 360 and 390", () => {
    for (const c of [["Game fish", "Salmon"], ["Runs", "Depth"]]) {
      const need = strip(c, SEGMENT_PAD) + GAP + KEY_TARGET;
      expect([need <= room(360), need <= room(390)]).toEqual([true, true]);
    }
  });
});
