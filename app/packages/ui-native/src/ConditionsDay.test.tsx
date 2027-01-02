/**
 * (T582, F2) A WATER'S CONDITIONS VIEW NEVER FOLLOWS THE REGULATIONS DAY. (T2196) Nor does it say a line about it: the page is now and the next days.
 *
 * MUTATION PIN: a Conditions view that follows the regulations day, or one that brings back the loose day line (T838), fails.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { bcNow, DAY_LINK_WORDS, dayWords, FORECAST_WINDOW } from "@app/core";
import type { Panel, WaterSource, SectionId } from "@app/data";
import { clearPanelCache } from "@app/ui";
import { ConditionsPanel } from "./ConditionsPanel";
import { LIGHT } from "./theme";

afterEach(cleanup);
beforeEach(clearPanelCache);

const SEC = 7 as SectionId;
/** no catchment area: no estimate, so the page is the gauge's own card (T2196: with an estimate that card is the gauge's own page) */
const PANEL: Panel = { areaKm2: null as never, members: [
  { station: "LEAD" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true }] };
const source = {
  panelsFor: async () => new Map([[SEC, PANEL]]),
  panelRoutes: async () => [{ station: "LEAD", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [SEC] }],
  lakeStationsFor: async () => new Map(), gaugeForSection: async () => null, traceToGauge: async () => [],
  gaugeSeries: async () => null, gaugeParameters: async () => ["discharge", "level"],
  gaugeNow: async () => ({ fetchedAt: Date.now() - 5 * 60_000,
                           value: { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: new Date().toISOString() } }),
} as unknown as WaterSource;
const feed = { index: async () => ({ stations: { LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15 } } }) };
const ahead = (n: number) => { const t = bcNow(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() + n, 12); };
const mount = (regsDay: Date | null | undefined, horizon: 0 | 3 = 0) =>
  render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} scroll={false} horizon={horizon} regsDay={regsDay} />);

describe("(T582) Conditions and the regulations day", () => {
  it("(T2196) is on today whatever the regulations day, and has no line about it: inside the window, past it, or on a day ahead", async () => {
    for (const [regs, horizon] of [[ahead(2), 0], [ahead(10), 3], [ahead(FORECAST_WINDOW + 4), 0], [null, 0], [undefined, 0]] as const) {
      mount(regs, horizon);
      await waitFor(() => expect(screen.getByTestId("gauge-card")).toBeTruthy());
      expect(screen.queryByTestId("conditions-day-label")).toBeNull();
      const said = document.body.textContent!;
      for (const line of regs ? [DAY_LINK_WORDS.inside(dayWords(regs)), `${dayWords(regs)} is past the forecast.`] : []) expect(said).not.toContain(line);
      cleanup(); clearPanelCache();
    }
  });
});
