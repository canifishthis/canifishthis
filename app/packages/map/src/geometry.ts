/** (T1462) the map furniture's numbers, a module of its own so a part outside the map (`CornerStrip`) reads them without loading the map. */
/**
 * (T424, T1431, T1462) THE MAP'S FURNITURE, one geometry for the web and the phone: the row over the foot (`footRow` above) holds
 * the logo, Esri's badge and (at the right) the credit words on the one grid (`scaleLeft` = 16 px = `MAP_EDGE`, the search
 * field's, the rail's and the key chip's edge); the scale stands at the top (`scaleAt`).
 */
export const GEOMETRY = {
  // the top-left corner (`MapScreen`'s `map-corner`): it starts `cornerTop` under the bar, its rows stand `cornerGap` apart; the day chip is
  // `dayChip` tall (`CornerStrip`'s `MAP_CELL` + its 1 px edges); the scale stands under the corner (`scaleAt`)
  scaleLeft: 16, scaleMax: 92, rowBottom: 8, cornerTop: 8, cornerGap: 8, dayChip: 44, buttonGap: 14,
  right: 16, cornerButton: 60, bottom: 10, chip: 28, target: 44, gap: 6, esriBadgeMax: 100, cardMax: 340,
  // (T1435) the printed credit words: 12 px (the floor for words) on a 14 px line; `wordsMin` the least width they are given before the badge stacks
  lineFont: 12, lineHeight: 14, wordsMin: 140,
} as const;
