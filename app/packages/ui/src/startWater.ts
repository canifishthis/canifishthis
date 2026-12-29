/**
 * (T2099, owner 2026-12-28 "A: Pin button") A SPOT ADDED FROM A WATER'S OWN PAGE: what the add page starts with, read from the release before
 * it opens. The water is the one whose page the pin was pressed on, whole (`pickedWater`), at the section that page is about, and no other:
 * no water is ever picked for the reader by where a pin stands.
 */
import { mergeNav, nearestPart, SPOT_REACH_KM, type LatLon, type PartShape } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import { loadRawWaterGroup, targetFor, type RegsStore } from "@app/data/regs";
import { pickedWater, type PickedWater } from "./capture";
import { frameSection } from "./frameView";
import type { WaterFrame } from "./route";
import { partShape } from "./searchPart";

export interface StartWater {
  /** null: the release could not be read, so the reader taps the water */
  water: PickedWater | null;
  /** where the map opens: the box of the part the page showed, else the place it was opened at */
  box: PartShape["box"];
  at: LatLon | null;
  /** each part's shape and middle section: a place beside the river takes the readings of the nearest one */
  near: readonly { sid: SectionId; shape: PartShape }[];
  /** which of `near` the page showed; -1: none */
  on: number;
}

export async function startWaterOf(store: RegsStore, source: Pick<WaterSource, "waterFor" | "water">, f: WaterFrame): Promise<StartWater> {
  const ord = f.item === null ? null : await store.itemOrd(f.item);
  if (f.item === null || ord === null)
    return { water: f.tapSid === null ? null : await pickedWater(source, f.tapSid), box: null, at: f.at, near: [], on: -1 };
  const item = f.item, nav = await store.navRows(ord);
  const shown = f.part === null ? await targetFor(store, item, f.tapSid) : null;
  const part = f.part ?? (shown?.kind === "part" ? shown.partIx : nav.geo[0]!.partIx);
  // the parts whose rules read alike are one part on the page (T228); a tidal part is in no such group
  const whole = mergeNav(await loadRawWaterGroup(store, item), () => "").parts.find((p) => p.item === item && p.pieces.includes(part));
  // by its id, never through the section: this water and no other
  const section = frameSection(f, part, nav)!, w = await source.water(item);
  return { water: w && { section, item, name: w.name, lit: w.sections }, at: f.at,
           box: whole?.box ?? nav.geo.find((g) => g.partIx === part)?.box ?? null,
           near: nav.geo.map((g) => ({ sid: g.midSid as SectionId, shape: partShape(nav, item, g.partIx) })), on: nav.geo.findIndex((g) => g.partIx === part) };
}

/** The part `p` is at, as a saved spot's Rules button asks (`SPOT_REACH_KM`): its index in `near`; null: none is known. */
export const nearPart = (near: StartWater["near"], p: LatLon | null): number | null =>
  p === null ? null : nearestPart(p, SPOT_REACH_KM, near.map((n) => n.shape));
