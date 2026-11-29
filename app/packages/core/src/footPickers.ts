/**
 * (T1189, owner 2026-11-28) THE MAP FOOT'S PICKERS: the words of the choice that floats at the foot of the Conditions and Info maps
 * (the Rules map's is `SALMON_WORDS.toggle`: Trout & char | Salmon), and which Info segments a release can draw.
 *
 *   Conditions  [ Flow | Level | Temp ]   one quantity on the map (the Layers sheet's Show is the same state)
 *   Info        [ Runs | Stocked | Depth ]  a segment is DRAWN ONLY WHEN ITS DATA IS PRESENT (`infoSegments`): with one, two or three it
 *               still reads as one picker; today only Runs is fed (Stocked and Depth wait for lane (ii)'s data).
 */

/** The Conditions quantities, in the order the picker draws them: the key is the map's `FlowParam`. */
export const CONDITIONS_PICKER = {
  label: "Show on the map",
  options: [
    { key: "discharge", chip: "Flow", said: "Flow: how much water, against its record for the date" },
    { key: "level", chip: "Level", said: "Level: how high the water stands, from level gauges only" },
    { key: "temperature", chip: "Temp", said: "Temperature: at the gauges that measure it" },
  ],
} as const;
export type ConditionsOption = (typeof CONDITIONS_PICKER.options)[number]["key"];

/** The Info map's segments (PROPOSAL, the owner judges the words "Info on the map", "Runs", "Stocked", "Depth" and their spoken forms): Runs is today's Runs map; Stocked and Depth are drawn once the release carries their values. */
export const INFO_PICKER = {
  label: "Info on the map",
  segments: {
    runs: { chip: "Runs", said: "Runs: when fish are in the water" },
    stocked: { chip: "Stocked", said: "Stocked: when a lake was last stocked" },
    depth: { chip: "Depth", said: "Depth: lakes with a depth survey" },
  },
} as const;
export type InfoSegment = keyof typeof INFO_PICKER.segments;
const INFO_ORDER: readonly InfoSegment[] = ["runs", "stocked", "depth"];

/** The Info segments whose data is present, in the picker's one order (Runs, Stocked, Depth). */
export function infoSegments(has: Readonly<Record<InfoSegment, boolean>>): readonly InfoSegment[] {
  return INFO_ORDER.filter((k) => has[k]);
}
