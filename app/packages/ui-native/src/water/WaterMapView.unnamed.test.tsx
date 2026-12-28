/**
 * (T1545, owner 2026-12-13 "A: Map tab for unnamed") THE MAP OF AN UNNAMED REACH: the same `WaterMapView` a named water has, over a
 * group of one part holding the one tapped section (`@app/ui/reachMap`), on the committed regs fixture release with its lines.
 * The map renderer is stubbed (no WebGL in jsdom) and records what it is handed; the controls are the real component. Mounted as
 * the phone's and the web's alike (one view: the renderer is the engine's).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { SectionId } from "@app/data";
import type { MapProps } from "@app/map";
import { openRegsFixtureWithLines, regsFixtureUnnamedTaps } from "@app/data/release/node";
import { LIGHT } from "../theme";

const seen: { props: MapProps | null } = { props: null };
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: MapProps) => { seen.props = p; return null; },
}));
const { WaterMapView } = await import("./WaterMapView");
afterEach(() => { cleanup(); seen.props = null; });

const MAP = { at: { atlas: "a", basemap: "b" } as never, theme: "light", camera: { lon: -122, lat: 49, zoom: 8 }, view: "plain" };
const AT = { lat: 49.2, lon: -121.5 };

function mount(sid: number, at: { lat: number; lon: number } | null = AT) {
  const calls: string[] = [];
  render(<WaterMapView loader={openRegsFixtureWithLines()} item={null} part={null} tapSid={sid as SectionId} at={at} palette={LIGHT} map={MAP}
                       onOpenWater={(i, p) => calls.push(`open ${i} at ${p}`)} onShowRegs={(i, p) => calls.push(`regs ${i} part ${p}`)}
                       onOtherSection={(s) => calls.push(`other ${s}`)} onCross={(i, p) => calls.push(`cross ${i} at ${p}`)} />);
  return calls;
}

describe("(T1545) the Map of an unnamed reach", () => {
  it("lights its one section, frames its box round the tap, and its Show regulations is the reach's own page", async () => {
    const unnamed = regsFixtureUnnamedTaps()[0]!.handle;
    const calls = mount(unnamed);
    await waitFor(() => expect(screen.getByTestId("water-map-regs")).toBeTruthy(), { timeout: 20_000 });
    // the one section is the part: lit; nothing else of a water to dim to
    expect([...(seen.props?.highlight ?? [])]).toEqual([unnamed]);
    const fit = seen.props?.fit as { bbox: number[] } | undefined;
    expect(fit?.bbox).toHaveLength(4);
    const [w, s, e, n] = fit!.bbox as [number, number, number, number];
    expect([w < AT.lon && AT.lon < e, s < AT.lat && AT.lat < n]).toEqual([true, true]);
    // framed round the tap (about 2 km across), never on the section's whole span, which can be tens of km
    expect(e - w).toBeLessThan(0.05);
    expect(n - s).toBeLessThan(0.05);
    expect((seen.props?.fit as { maxZoom?: number }).maxZoom).toBeGreaterThan(12);
    // the map steps in about the tap until its tiles carry the reach's line (`waterLine.at`)
    expect(seen.props?.waterLine?.at).toEqual(AT);
    expect(seen.props?.waterLine?.box).toBeUndefined();   // (T1742) the release has no box for a water with no name
    // no parts to step to: a reach is one part
    expect(screen.queryByTestId("water-map-parts-toggle")).toBeNull();
    fireEvent.click(screen.getByTestId("water-map-regs"));
    // the page is asked for by the reach's durable PLACE key, never a section id (AGENTS rule 5)
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatch(/^regs place:\d+:\d+ part 0$/);
  });

  it("a reach with no tap point has no frame: the map says it is unavailable, never draws somewhere else", async () => {
    const unnamed = regsFixtureUnnamedTaps()[0]!.handle;
    mount(unnamed, null);
    await waitFor(() => expect(screen.queryByTestId("water-map-regs")).toBeNull());
    expect(seen.props?.highlight?.length ?? 0).toBe(0);
  });
});
