/**
 * (T1189, owner 2026-11-28) THE MAP FOOT'S PICKERS: the words of the choice that floats at the foot of the Conditions and Info maps
 * (the Rules map's is `SALMON_WORDS.toggle`: Game fish | Salmon), and which Info segments a release can draw.
 *
 *   Conditions  [ Flow | Level | Temp ]   one quantity on the map (the Layers sheet's Show is the same state)
 *   Info        [ Runs | Stocked | Depth ]  a segment is DRAWN ONLY WHEN ITS DATA IS PRESENT (`infoSegments`): with one, two or three it
 *               still reads as one picker; today only Runs is fed (Stocked and Depth wait for lane (ii)'s data).
 */

import { LAYER_WORDS } from "./layers";
import type { Horizon } from "./conditions";

/** The Conditions quantities, in the order the picker draws them: the key is the map's `FlowParam`. */
export const CONDITIONS_PICKER = {
  label: "Show on the map",
  options: [
    { key: "discharge", chip: "Flow", said: "Flow: how much water, against its record for the date" },
    { key: "level", chip: "Level", said: "Level: how high the water stands, from level gauges only" },
    { key: "temperature", chip: "Temp", said: "Temperature: at the gauges that measure it" },
    /** (T1399, T1372 item 7, T1304; owner 2026-12-04 "A: 4th segment + Key chip") Change is a MODE of Flow: the picker's fourth segment, on the map and in the card */
    { key: "change", chip: "Change", said: "Change: how the flow moves from the day before" },
  ],
} as const;
export type ConditionsOption = (typeof CONDITIONS_PICKER.options)[number]["key"];

/** what the Conditions picker reads and sets: the quantity (Flow, Level, Temp) and the held horizon (a day, or `"change"`) */
export interface ConditionsPicked { readonly quantity: "discharge" | "level" | "temperature"; readonly horizon: Horizon }

/**
 * (T1304, T1399) WHICH SEGMENT IS LIT: Change when Flow is shown on the Change horizon; Flow only when it is on a day, so exactly one
 * segment is lit and a held Change never lights Flow too.
 */
export function conditionsOptionOn(key: ConditionsOption, at: ConditionsPicked): boolean {
  if (key === "change") return at.quantity === "discharge" && at.horizon === "change";
  if (key === "discharge") return at.quantity === "discharge" && at.horizon !== "change";
  return at.quantity === key;
}

/**
 * (T1304, T1399) WHAT A TAP SETS, the way back from Change included: Change is Flow on the Change horizon; Flow is Flow on Now when
 * Change is held (a day is what Flow answers); Level and Temp set the quantity and leave the held horizon alone.
 */
export function conditionsOptionPress(key: ConditionsOption, at: ConditionsPicked): ConditionsPicked {
  if (key === "change") return { quantity: "discharge", horizon: "change" };
  if (key === "discharge") return { quantity: "discharge", horizon: at.horizon === "change" ? 0 : at.horizon };
  return { quantity: key, horizon: at.horizon };
}

/** The Info map's segments (PROPOSAL, the owner judges the words "Facts on the map", "Runs", "Stocked", "Depth" and their spoken forms): Runs is today's Runs map; Stocked and Depth are drawn once the release carries their values. */
export const INFO_PICKER = {
  label: "Facts on the map",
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

/**
 * (T1301 A, owner 2026-11-29: "when switching from depth to runs the toggle should stay in same place") THE INFO FOOT'S HEIGHT IS
 * KEPT: the Runs foot (the slider) and the Depth foot (the key) are not the same height, and the picker floats over the foot, so a
 * switch moved the picker by the difference (15 px at 390 wide). The foot under the picker is held at the taller of the two heights
 * seen; the shorter one stands at the top of that room. Heights are what the layout measured, whole pixels; one never seen is 0.
 */
export type InfoFootHeights = Readonly<Record<"runs" | "depth", number>>;
export const NO_INFO_FOOT_HEIGHTS: InfoFootHeights = { runs: 0, depth: 0 };

/** The heights after the layout reported `h` for `which` (the same object back when nothing changed, so a state set is a no-op). */
export function withFootHeight(seen: InfoFootHeights, which: keyof InfoFootHeights, h: number): InfoFootHeights {
  const whole = Math.max(0, Math.round(h));
  return seen[which] === whole ? seen : { ...seen, [which]: whole };
}

/** The room the foot under the picker keeps, in either segment. */
export function infoFootRoom(seen: InfoFootHeights): number {
  return Math.max(seen.runs, seen.depth);
}

/** The Depth segment's spoken label while its data is not there: "Depth: lakes with a depth survey. <why>". */
export const depthWaitAria = (wait: keyof typeof LAYER_WORDS.tags): string => `${INFO_PICKER.segments.depth.said}. ${LAYER_WORDS.tags[wait]}`;
