/**
 * (T348, owner 2026-11-02: "we got the new river forecast in but the colors didn't update and still showed blank") A NEW
 * FEED REPAINTS IN PLACE. The update service takes a changed index (`feed.offer`) and bumps the sync `epoch`
 * (`useSync`, `onFeedChange`); the Conditions colouring re-asks the feed on that epoch and hands the map a new values
 * table — no restart, no wait for the next poll. Mounted, because the bug is a hook that never re-asks.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { buildStandingClasses, type PanelMember, type StationId, type WaterSource } from "@app/data";
import { useConditionsColour, type ConditionsColourVM } from "./conditionsColour";
import { feedMoved } from "./feedVersion";
import { NetContext, NO_NET } from "./net";
import type { PanelFeed } from "./panel";

afterEach(cleanup);

const st = (s: string) => s as StationId;
const member = (station: string, areaKm2: number): PanelMember =>
  ({ station: st(station), role: "up", areaKm2, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true });
const CLASSES = buildStandingClasses("r-test", [{ sid: 5, panel: 1, areaKm2: 120 }],
  new Map([[1, [member("A", 100)]]]), new Map(), new Map());
const source = { standingClasses: async () => CLASSES } as unknown as WaterSource;

function Probe({ feed, epoch, horizon, seen }: { feed: PanelFeed; epoch: number; horizon: 0 | 1;
                                                 seen: (v: ConditionsColourVM) => void }) {
  seen(useConditionsColour({ source, feed, paired: true, onConditions: true, quantity: "discharge", horizon,
                             visible: [], epoch }));
  return null;
}

describe("(T1682) the classes that could not be read", () => {
  it("are asked for again when the line comes back", async () => {
    let offline = true, last: ConditionsColourVM | null = null;
    const src = { standingClasses: async () => { if (offline) throw new Error("cut"); return CLASSES; } } as unknown as WaterSource;
    const feed = { index: async () => ({ stations: { A: { percentile: 0.3, discharge: 0.3, parameter: "discharge" } } }) } as unknown as PanelFeed;
    const Ask = () => { last = useConditionsColour({ source: src, feed, paired: true, onConditions: true, quantity: "discharge", horizon: 0, visible: [] }); return null; };
    const tree = () => <NetContext.Provider value={{ ...NO_NET, mode: { low: false, why: null, offline } }}><Ask /></NetContext.Provider>;
    const r = render(tree());
    await act(async () => {});
    expect((last as ConditionsColourVM | null)?.standing?.values ?? null).toBeNull();
    offline = false;
    r.rerender(tree());
    await waitFor(() => expect((last as ConditionsColourVM | null)?.standing?.values?.section(0)).toBeGreaterThanOrEqual(0));
  });
});

describe("(T1951) the feed's own index, in after its saved copy was painted", () => {
  it("repaints the map in place, with no new epoch", async () => {
    let p = 0.3, last: ConditionsColourVM | null = null;
    const feed = { index: async () => ({ stations: { A: { percentile: p, discharge: p, parameter: "discharge" } } }) } as unknown as PanelFeed;
    const value = () => last?.standing?.values?.section(0);
    render(<Probe feed={feed} epoch={0} horizon={0} seen={(v) => { last = v; }} />);
    await waitFor(() => expect(value()).toBeGreaterThanOrEqual(0));
    const saved = value()!;
    p = 0.9;
    await act(async () => { feedMoved("gauges"); });
    await waitFor(() => expect(value()).toBeGreaterThan(saved));
  });
});

describe("T348: a new feed reaches the map without a restart", () => {
  it("the forecast arrives (a new index, the epoch bumped): the forecast day's sections go from blank to coloured", async () => {
    // the index before the forecast: A reports now, no forecast day
    let idx: unknown = { stations: { A: { percentile: 0.3, discharge: 0.3, parameter: "discharge" } } };
    const feed = { index: async () => idx } as unknown as PanelFeed;
    let last: ConditionsColourVM | null = null;
    const seen = (v: ConditionsColourVM) => { last = v; };
    const value = () => last?.standing?.values?.section(0);
    const r = render(<Probe feed={feed} epoch={0} horizon={1} seen={seen} />);
    await waitFor(() => expect(last?.standing?.values).toBeTruthy());
    const before = value()!;
    expect(before >= 0).toBe(false);                                  // +1 day: nothing to say yet — no colour
    // the update service took the new index (the forecast's +1 day in it) and said so
    idx = { stations: { A: { percentile: 0.3, discharge: 0.3, parameter: "discharge", ahead: { 1: { discharge: 0.8 } } } } };
    await act(async () => { r.rerender(<Probe feed={feed} epoch={1} horizon={1} seen={seen} />); });
    await waitFor(() => expect(value()! >= 0).toBe(true));          // coloured, in place
  });
});
