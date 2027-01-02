/**
 * (T168) THE CONDITIONS PANEL, WIRED: `useConditionsView` reads each station's water (`WaterSource.gaugeWaters`), and the
 * count line, the gauge switch and the donor rows all group from that one answer. A panel with its own gauge and a
 * silent donor; a gauged lake read at its own station.
 *
 * Mutation (run 2026-10-24, failed both tests and was reverted): `useGaugeSides` answering no waters instead of asking
 * `source.gaugeWaters` — every station a donor, the count line and the groups wrong.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createNotifySettings, NOTIFY_DEFAULT, type Panel, type WaterSource, type SectionId } from "@app/data";
import { clearPanelCache, NotifyRoot, type GaugeGroupVM, type NotifyControls } from "@app/ui";
import { AlertMe } from "./AlertMe";
import { ConditionsPanel } from "./ConditionsPanel";
import { GaugeGroups } from "./GaugeGroups";
import { LIGHT } from "./theme";

afterEach(cleanup);
beforeEach(clearPanelCache);

const SEC = 7 as SectionId;
const member = (station: string) => ({ station: station as never, role: "up" as const, areaKm2: 60,
                                       years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true });
const PANEL: Panel = { areaKm2: 50, members: [member("OWN"), member("FAR")] };

const source = (o: { panel: Panel | null; lake?: string }) => ({
  panelsFor: async () => new Map(o.panel ? [[SEC, o.panel]] : []),
  panelRoutes: async () => (o.panel ? o.panel.members : []).map((m) => ({
    station: m.station, name: null, lat: 49, lon: -122, role: "up", path: [SEC] })),
  lakeStationsFor: async () => new Map(o.lake ? [[SEC, o.lake]] : []),
  gaugePoints: async () => (o.lake ? [{ station: o.lake, name: "A LAKE AT ITS OUTLET", lon: -122, lat: 49, mag: 1 }] : []),
  gaugeWaters: async () => ({ waters: ["gnis:1"], gauges: new Map([
    ["OWN", { item: "gnis:1", section: 7 }], ["FAR", { item: "gnis:2", section: 9 }],
    ["LAKEG", { item: "gnis:1", section: 7 }]]) }),
  gaugeForSection: async () => null,
  traceToGauge: async () => [],
  gaugeSeries: async () => null,
  gaugeParameters: async () => ["discharge"],
  gaugeNow: async (st: string) => (st === "OWN" || st === "LAKEG"
    ? { fetchedAt: Date.now() - 5 * 60_000, value: { discharge: 12.5, level: null, percentile: 0.45, standing: "normal",
                                                     at: "2026-10-23T06:00:00Z" } } : null),
}) as unknown as WaterSource;

// OWN reads; FAR is not on ECCC's real-time list
const feed = { index: async () => ({ listed: ["OWN", "LAKEG"], stations: {
  OWN: { percentile: 0.45, parameter: "discharge" as const, discharge: 0.45 } } }) };

describe("(T168) the conditions panel, grouped", () => {
  it("a panel: the count line, the switch and the rows group from one answer", async () => {
    render(<ConditionsPanel source={source({ panel: PANEL })} section={SEC} palette={LIGHT} feed={feed}
                            scroll={false} day={new Date(2026, 9, 23, 12)} />);
    // (T920) the gauge legend is a fold, closed by default: its words say how many; opened, the count line leads it
    await waitFor(() => expect(screen.getByTestId("gauges-fold")).toBeTruthy());
    expect(screen.queryByTestId("gauge-count")).toBeNull();
    fireEvent.click(screen.getByTestId("gauges-fold").querySelector("[role=button]")!);
    await waitFor(() => expect(screen.getByTestId("gauge-count")).toBeTruthy());
    expect(screen.getByTestId("gauge-count").textContent).toBe("1 gauge on this water · 1 not reporting");
    // the switch (T367: the card's title opens it): OWN on this water (the chart's gauge), FAR folded under the donors
    expect(screen.getByTestId("gauge-pick-count").textContent).toBe("1 gauge");   // (T2144) those that report, as the box above counts. MUTATION: FAR counted too
    fireEvent.click(screen.getByTestId("gauge-pick"));
    expect(screen.getByTestId("switch-groups-own").textContent).toBe("OWN100%");
    const fold = screen.getByTestId("switch-groups-donor-fold");
    expect(fold.getAttribute("aria-label")).toBe("1 gauge from other waters not reporting. Show them");
    expect(screen.queryByRole("radio", { name: /FAR/ })).toBeNull();
    fireEvent.click(fold);
    expect(screen.getByRole("radio", { name: /FAR/ })).toBeTruthy();
    // the rows: the same grouping
    expect(screen.getByTestId("donor-groups-own").textContent?.startsWith("ON THIS WATEROWN")).toBe(true);
    expect(screen.getByTestId("donor-groups-donor-fold").getAttribute("aria-label"))
      .toBe("1 gauge from other waters not reporting. Show them");
  });

  it("a gauged lake: its own station is on this water", async () => {
    render(<ConditionsPanel source={source({ panel: null, lake: "LAKEG" })} section={SEC} palette={LIGHT} feed={feed}
                            scroll={false} day={new Date(2026, 9, 23, 12)} />);
    // (T920) no estimate here: the count line stands in the refusal's block, open (there is no gauge legend to fold)
    await waitFor(() => expect(screen.getByTestId("gauge-count")).toBeTruthy());
    expect(screen.getByTestId("gauge-count").textContent).toBe("1 gauge on this water");
  });
});

describe("(T2187) the switch without headings", () => {
  it("every gauge that reports stands before every fold, so none reads as one of the folded", () => {
    const row = (station: string) => ({ station }) as never;
    render(<GaugeGroups groups={[
      { side: "own", heading: "ON THIS WATER", shown: [row("OWN")], folded: [row("QUIET")], fold: { label: "1 not reporting", closed: "show", open: "hide" } },
      { side: "donor", heading: "OTHER", shown: [row("SLESSE")], folded: [], fold: null }] as never as GaugeGroupVM<{ station: string }>[]}
      render={(r) => <span>{r.station}</span>} keyOf={(r) => r.station} palette={LIGHT} headings={false} testID="sw" />);
    const words = document.body.textContent!;
    expect(words.indexOf("SLESSE")).toBeGreaterThan(-1);
    expect(words.indexOf("SLESSE")).toBeLessThan(words.indexOf("1 not reporting"));   // MUTATION PIN: drawn group by group
  });
});

describe("(T1694) the open alert editor belongs to its gauge", () => {
  it("another gauge picked: the editor starts again; opened there, it holds that gauge's own number", async () => {
    let text: string | null = JSON.stringify({ ...NOTIFY_DEFAULT });
    const controls: NotifyControls = {
      settings: createNotifySettings({ read: () => text, write: (t) => { text = t; } }),
      platform: { permission: async () => "granted", ask: async () => "granted", openSettings: () => {}, schedule: async () => {}, onResume: () => () => {} },
    };
    const reads: Record<string, number> = { OWN: 12.5, FAR: 380 };
    const src = { ...source({ panel: PANEL }), gaugeNow: async (st: string) => ({ fetchedAt: Date.now(), value: {
      discharge: reads[st], level: null, percentile: 0.45, standing: "normal", parameter: "discharge",
      at: new Date(Date.now() - 5 * 60_000).toISOString() } }) } as unknown as WaterSource;
    render(<NotifyRoot controls={controls}>
      <ConditionsPanel source={src} section={SEC} palette={LIGHT} feed={{ index: async () => ({ listed: ["OWN", "FAR"], stations: {
        OWN: { percentile: 0.45, parameter: "discharge" as const, discharge: 0.45 }, FAR: { percentile: 0.5, parameter: "discharge" as const, discharge: 0.5 } } }) }}
                       scroll={false} day={new Date()} />
    </NotifyRoot>);
    const box = () => screen.getByTestId<HTMLInputElement>("alert-form-value").value;
    await waitFor(() => expect(document.body.textContent).toContain("12.5"));   // the card's reading is in
    fireEvent.click(await screen.findByTestId("alert-me-open"));
    await waitFor(() => expect(box()).toBe("12.5"));
    fireEvent.click(screen.getByTestId("gauge-pick"));
    const fold = screen.queryByTestId("switch-groups-donor-fold");
    if (fold) fireEvent.click(fold);
    fireEvent.click(screen.getByRole("radio", { name: /FAR/ }));
    await waitFor(() => expect(screen.queryByTestId("alert-form")).toBeNull());   // MUTATION PIN: still open, "12.5"
    await waitFor(() => expect(document.body.textContent).toContain("380"));
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await waitFor(() => expect(box()).toBe("380"));
  });
});

describe("(T1991) an alert not saved yet outlives the card's empty moment", () => {
  const ui = (controls: NotifyControls, src: WaterSource, quantity: "discharge" | "level" = "discharge") => (
    <NotifyRoot controls={controls}><AlertMe palette={LIGHT} source={src} target={{ station: "OWN", stationName: "OWN", quantity, current: 54, water: null }} /></NotifyRoot>);
  const setup = () => {
    let text: string | null = JSON.stringify({ ...NOTIFY_DEFAULT });
    return { settings: createNotifySettings({ read: () => text, write: (t) => { text = t; } }),
      platform: { permission: async () => "granted", ask: async () => "granted", openSettings: () => {}, schedule: async () => {}, onResume: () => () => {} } } as NotifyControls;
  };
  const src = source({ panel: PANEL });
  const fill = () => {
    fireEvent.click(screen.getByTestId("alert-me-open"));
    fireEvent.click(screen.getByTestId("alert-form-below"));
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "38" } });
  };
  const shown = () => [screen.queryByTestId("alert-form") !== null, screen.queryByTestId<HTMLInputElement>("alert-form-value")?.value ?? null,
                       screen.queryByTestId("alert-form-below")?.getAttribute("aria-checked") ?? null];

  it("the card goes and comes back: the form is open with what was typed; after Cancel, or after ten minutes, it is not", async () => {
    const c = setup();
    let view = render(ui(c, src));
    fill();
    view.unmount();
    view = render(ui(c, src));
    expect(shown()).toEqual([true, "38", "true"]);
    fireEvent.click(screen.getByTestId("alert-form-cancel"));
    view.unmount();
    view = render(ui(c, src));
    expect(shown()).toEqual([false, null, null]);
    fill();
    view.unmount();
    const later = Date.now() + 10 * 60_000 + 1000;
    const clock = vi.spyOn(Date, "now").mockReturnValue(later);
    try { render(ui(c, src)); expect(shown()).toEqual([false, null, null]); } finally { clock.mockRestore(); }
  });
  it("the gauge sends only its level now: a form on its flow does not come back", () => {
    const c = setup();
    const view = render(ui(c, src));
    fill();
    view.unmount();
    render(ui(c, src, "level"));
    expect(shown()).toEqual([false, null, null]);
  });
  it("saved: it does not open again", async () => {
    const c = setup();
    const view = render(ui(c, src));
    fill();
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    view.unmount();
    render(ui(c, src));
    expect([shown(), c.settings.read().rules.length]).toEqual([[false, null, null], 1]);
  });
});
