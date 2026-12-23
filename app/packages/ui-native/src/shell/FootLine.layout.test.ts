/**
 * (T1401) THE PICKER AND THE KEY CHIP ARE ONE LINE on a 360 and a 390 px phone. jsdom has no layout, so this is the line's arithmetic from
 * the constants the parts are built from, with a generous width for a word (0.62 em a letter: wider than the face): the room the cells have
 * (the window, less the line's two edges: (T1431) the © is no longer in the line, it stands in the row over it), against the picker, the 6 px gap and the Key chip.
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
import { FOOT_EDGE } from "./FootLine";
import { SWITCH_FISH_WIDTH } from "../SwitchFish";

const EM = 0.62;
const word = (s: string, px: number) => Math.ceil(s.length * px * EM);
const room = (w: number) => w - 2 * FOOT_EDGE;
/** a strip: 1 px edge each side, each segment its words (13 px) and side padding, at least `SEGMENT_MIN` */
const strip = (chips: readonly string[], pad: number) => 2 + chips.reduce((n, c) => n + Math.max(SEGMENT_MIN, word(c, 13) + 2 * pad), 0);
const GAP = 6;

describe("the foot line's picker and Key chip", () => {
  it("(T1431) the line keeps no room for a ©: its right edge is the grid's 16 px, and the press box is the geometry's 44", () => {
    expect([FOOT_EDGE, MAP_GEOMETRY.target]).toEqual([16, 44]);
  });
  // (T1408 review) Conditions' fit at 320 / 360 / 390 and its wrap at 1.15x and 1.3x are measured as laid out, with the real face, in
  // `tools/system-text-labels.test.ts` ("the Conditions line"); the 0.62 em guess here was not the face.
  it("no cell is narrower than 44 px, and the chip is a 44 px square", () => {
    expect([SEGMENT_MIN, KEY_TARGET]).toEqual([44, 44]);
  });
  it("Rules (Game fish | Salmon, each with its painted fish) and Info (Runs | Depth) with the chip fit one line at 320, 360 and 390", () => {
    const FISH = SWITCH_FISH_WIDTH + 5;   // a painted fish and the cell's 5 px gap, where an icon was
    for (const [c, art] of [[["Game fish", "Salmon"], FISH * 2], [["Runs", "Depth"], 0]] as const) {
      const need = strip(c, SEGMENT_PAD) + art + GAP + KEY_TARGET;
      expect([need <= room(320), need <= room(360), need <= room(390)]).toEqual([true, true, true]);
    }
  });
});

/** (T1655, owner 2026-12-19 "could we not have key being skinnier on desktop then ?") a desktop's narrow key beside the centred card */
import { DESK_KEY_LEAST, DESK_KEY_WIDTH, deskKeyBeside } from "./FootLine";
import { LEGEND_CARD_WIDE } from "../Chrome";

describe("(T1655) a desktop's narrow key stands beside the centred card where there is room", () => {
  // a 1280 and a 1512 window less the 92 px nav rail
  it("beside the Conditions day tiles at 1280 wide (narrower than its widest), at its widest at 1512", () => {
    expect(deskKeyBeside(1188, LEGEND_CARD_WIDE)).toBe(1188 / 2 - LEGEND_CARD_WIDE / 2 - 8 - FOOT_EDGE);
    expect(deskKeyBeside(1188, LEGEND_CARD_WIDE)).toBeGreaterThanOrEqual(DESK_KEY_LEAST);
    expect(deskKeyBeside(1420, LEGEND_CARD_WIDE)).toBeGreaterThanOrEqual(DESK_KEY_WIDTH);
  });
  it("over the Facts runs card (988 px), which leaves no room beside it", () => {
    expect(deskKeyBeside(1420, 988)).toBeLessThan(DESK_KEY_LEAST);
  });
});
