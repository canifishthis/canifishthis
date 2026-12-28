/**
 * (T1401, T2007) THE KEY AND THE TABS ARE ONE LINE at normal text on a 320, a 360 and a 390 px phone. jsdom has no layout, so this is the
 * line's arithmetic from what the parts ask for (`labelMinWidth`, a safe over-estimate). The same line laid out in Chrome with the real face,
 * and its wrap at 1.15x and 1.3x: `tools/system-text-labels.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { CONDITIONS_PICKER, INFO_PICKER, KEY_WORD_MIN_WIDTH, MAP_KEY, SALMON_WORDS } from "@app/core";
import { TAB_EM } from "./FootTabs";
import { SWITCH_FISH_WIDTH } from "../SwitchFish";
import { TYPE, labelMinWidth } from "../type";

/** every tab is as wide as the widest needs: its word, 4 px at each side, and on the Rules map its fish and a 5 px gap */
const tabs = (words: readonly string[], fish = 0) => words.length * Math.max(44, ...words.map((w) => labelMinWidth(w, TYPE.regsBodyBold, 1, 8, TAB_EM) + fish));
/** the Key: 16 px, three bars, 12 px and a hairline; from 360 px its word too */
const key = (w: number) => 16 + 20 + 12 + 1 + (w >= KEY_WORD_MIN_WIDTH ? 6 + labelMinWidth(MAP_KEY.chip.chipLabel, { fontSize: 15 }, 1, 0, TAB_EM) : 0);

describe("the foot line's tabs and Key", () => {
  it.each([320, 360, 390])("%i px wide: one line on all three maps", (w) => {
    const fish = SWITCH_FISH_WIDTH + 5;
    const need = { rules: tabs(Object.values(SALMON_WORDS.toggle.rail), fish), conditions: tabs(CONDITIONS_PICKER.options.map((o) => o.chip)),
                   facts: tabs(Object.values(INFO_PICKER.segments).map((s) => s.chip)) };
    for (const [map, n] of Object.entries(need)) expect([map, n + key(w) <= w]).toEqual([map, true]);
  });
});

/** (T1655, owner 2026-12-19 "could we not have key being skinnier on desktop then ?") a desktop's narrow key beside the centred card */
import { FOOT_EDGE, DESK_KEY_LEAST, DESK_KEY_WIDTH, deskKeyBeside } from "./FootLine";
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
