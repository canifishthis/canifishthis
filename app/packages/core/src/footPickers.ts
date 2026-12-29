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
    { key: "discharge", chip: "Flow", said: "Flow: how much water, compared with past years on this date" },
    { key: "level", chip: "Level", said: "Level: how high the water is. Level gauges only." },
    { key: "temperature", chip: "Temp", said: "Temperature: at the gauges that measure it" },
    /** (T1401, T1372 item 7, T1304; owner 2026-12-04 "A: 4th segment + Key chip") Change is a MODE of Flow: the picker's fourth segment, on the map and in the card */
    { key: "change", chip: "Change", said: "Change: how much the flow is expected to rise or fall in the next 10 days" },
  ],
} as const;
export type ConditionsOption = (typeof CONDITIONS_PICKER.options)[number]["key"];

/** what the Conditions picker reads and sets: the quantity (Flow, Level, Temp) and the held horizon (a day, or `"change"`) */
export interface ConditionsPicked { readonly quantity: "discharge" | "level" | "temperature"; readonly horizon: Horizon }

/**
 * (T1304, T1401) WHICH SEGMENT IS LIT: Change when Flow is shown on the Change horizon; Flow only when it is on a day, so exactly one
 * segment is lit and a held Change never lights Flow too.
 */
export function conditionsOptionOn(key: ConditionsOption, at: ConditionsPicked): boolean {
  if (key === "change") return at.quantity === "discharge" && at.horizon === "change";
  if (key === "discharge") return at.quantity === "discharge" && at.horizon !== "change";
  return at.quantity === key;
}

/**
 * (T1304, T1401) WHAT A TAP SETS, the way back from Change included: Change is Flow on the Change horizon; Flow is Flow on Now when
 * Change is held (a day is what Flow answers); Level and Temp set the quantity and keep a held day. (T2103, owner 2026-12-28) A held Change
 * goes with the tap on any other segment: the Level tab was lit and a river's box still said "EXPECTED CHANGE".
 */
export function conditionsOptionPress(key: ConditionsOption, at: ConditionsPicked): ConditionsPicked {
  if (key === "change") return { quantity: "discharge", horizon: "change" };
  return { quantity: key, horizon: at.horizon === "change" ? 0 : at.horizon };
}

/** The Info map's segments (PROPOSAL, the owner judges the words "Facts on the map", "Runs", "Stocked", "Depth" and their spoken forms): Runs is today's Runs map; Stocked and Depth are drawn once the release carries their values. */
export const INFO_PICKER = {
  label: "Facts on the map",
  segments: {
    runs: { chip: "Runs", said: "Runs: when fish come in from the sea" },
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

/** The Depth segment's spoken label while its data is not there: "Depth: lakes with a depth survey. <why>". */
export const depthWaitAria = (wait: keyof typeof LAYER_WORDS.tags): string => `${INFO_PICKER.segments.depth.said}. ${LAYER_WORDS.tags[wait]}`;
