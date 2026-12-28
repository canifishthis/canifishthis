/**
 * (T1683) WHERE A GAUGE IS ON ITS WATER: the section the release matched the station to, so a tap on its dot, a link to it
 * and a reload of either open THAT stretch, never the water's first one (127 gauges opened another stretch, and on 21 of
 * them the page said open where the river at the gauge was closed).
 *
 * `listed`: the Conditions card of that section can show this gauge (it is one of the section's own speakers,
 * `speakerFor`). A few cannot (the North Arm Fraser gauge is in no list): those stay on the gauge's own page, never under a
 * water's name with another gauge's reading. Null: the gauge stands on no water of this release.
 */
import { reported } from "@app/core";
import { speakerFor, speaks, type ItemId, type SectionId, type StationId, type WaterSource } from "@app/data";
import { readGaugeStand, type ReleaseLoader } from "@app/data/release";
import { outsideTap, regsPartOf } from "./frameView";
import { loadRegsStore } from "./regs";
import type { GaugeHomeOf } from "./openWater";

export function gaugeHomeOf(loader: ReleaseLoader, source: Pick<WaterSource, "panelsFor" | "lakeStationsFor">): GaugeHomeOf {
  return async (station) => {
    const g = await readGaugeStand(loader, station);
    if (!g) return null;
    const sid = g.sid as SectionId, item = g.item as ItemId;
    const [part, panels, lakes, outside] = await Promise.all([
      // a failed read opens part-less, as a map tap does (each view asks the same `targetFor`), and is reported
      regsPartOf(loader)(item, sid).catch(reported(null)), source.panelsFor([sid]), source.lakeStationsFor([sid]),
      // (T1922) a gauge on a piece outside B.C. stands on no part of a water here: its own page stays, and a water picked on that page
      // opens as any other
      loadRegsStore(loader).then((s) => outsideTap(s, item, sid)).catch(reported(false))]);
    if (outside) return null;
    return { station: station as StationId, item, sid, at: g.at, part: part?.part ?? null,
             listed: speaks(speakerFor(panels.get(sid), lakes.get(sid)), station) };
  };
}
