/**
 * (T1560, a PROPOSAL; owner 2026-12-13: "the map is about how the headline was predicted ... the charts are separate") THE
 * CONNECTION MAP FOLLOWS THE HEADLINE, not the gauge box. `headlineGauge` is the lead with no reader's pick and no link's
 * `gauge=` (`leadOver` with a null pick): the heaviest reporting donor of the panel's flow answer, falling back as
 * `sheetLead` does. Picking a gauge in the box moves the chart and never this.
 *
 * `headTrace` picks what the card draws, by the switch (`traceMapMode`):
 *   today  the release's one matched gauge (`section_gauge`), with its facts
 *   x      the route to the headline's gauge (`panelRoutes`); its facts only where it IS the matched gauge
 *   y      the route to the headline's gauge, no facts
 * The facts (distance, magnitudes, share, trust) exist in the release for the matched gauge only, so a route to any other
 * member carries none.
 */
import type { PanelRoute, StationId } from "@app/data";
import type { GaugeTrace } from "@app/core";
import type { TraceMapMode } from "../traceMap";

export function headTrace(mode: TraceMapMode, headline: StationId | null, link: GaugeTrace | null,
                          routes: readonly PanelRoute[] | null): { trace: GaugeTrace | null; facts: boolean } {
  if (mode === "today" || headline === null) return { trace: link, facts: true };
  if (mode === "x" && link?.station === headline) return { trace: link, facts: true };
  const r = routes?.find((x) => x.station === headline);
  if (!r || !r.path.length) return { trace: null, facts: false };
  return {
    trace: { station: r.station, stationName: r.name, trust: null, path: r.path, metres: null,
             reachMagnitude: null, gaugeMagnitude: null, lon: r.lon, lat: r.lat },
    facts: false,
  };
}
