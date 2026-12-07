/**
 * (T1418, owner 2026-12-06 "Cap 2x") How far the map's own words on a phone follow the reader's text size
 * (`maxFontSizeMultiplier`): 2x, Android's largest, so an iPhone's top Accessibility size draws the same. Equal to
 * ui-native's `CAPPED_SCALE` (`tools/text-cap.test.ts` holds them equal); a lower cap on one line still wins.
 */
export const TEXT_GROWTH_CAP = 2;
