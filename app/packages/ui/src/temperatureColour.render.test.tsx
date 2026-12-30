/** (T2151) The rivers' temperatures as the map is told them: only on Conditions and a proven pair, by step, and moved by a new feed. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { buildTemperatureClasses, type StationId, type WaterSource } from "@app/data";
import type { PanelFeed } from "./panel";
import { useTemperatureColour } from "./temperatureColour";

afterEach(cleanup);

const own = (station: string) => [{ station: station as StationId, areaKm2: 100 }];
const CLASSES = buildTemperatureClasses("r", [{ sid: 5, areaKm2: 100, own: own("A") }, { sid: 6, areaKm2: 100, own: own("B") }], new Map());
function rig() {
  let asked = 0, idx: unknown = { stations: { A: { temperatureC: 4.9 }, B: { temperatureC: null } } };
  return { asked: () => asked, now: (stations: unknown) => { idx = { stations }; },
           source: { temperatureClasses: async () => { asked++; return CLASSES; } } as unknown as WaterSource,
           feed: { index: async () => idx } as unknown as PanelFeed };
}

describe("useTemperatureColour", () => {
  it("each class's step; a silent gauge has none; a new feed moves it", async () => {
    const t = rig(), p = { source: t.source, feed: t.feed, paired: true, on: true, epoch: 0 };
    const h = renderHook((i: Parameters<typeof useTemperatureColour>[0]) => useTemperatureColour(i), { initialProps: p });
    await waitFor(() => expect(h.result.current).toEqual({ labels: CLASSES, steps: ["t1", null] }));
    t.now({ A: { temperatureC: 5 }, B: { temperatureC: 21 } });
    h.rerender({ ...p, epoch: 1 });
    await waitFor(() => expect(h.result.current?.steps).toEqual(["t2", "t6"]));
  });

  it("asks the release for nothing off Conditions or on an unproven pair, and colours nothing", async () => {
    for (const off of [{ on: false, paired: true }, { on: true, paired: false }]) {
      const t = rig();
      const h = renderHook(() => useTemperatureColour({ source: t.source, feed: t.feed, epoch: 0, ...off }));
      await new Promise((r) => setTimeout(r, 20));
      expect([h.result.current, t.asked()]).toEqual([null, 0]);
    }
  });

  it("a pair that stops being proven takes the colours off", async () => {
    const t = rig(), p = { source: t.source, feed: t.feed, paired: true, on: true, epoch: 0 };
    const h = renderHook((i: Parameters<typeof useTemperatureColour>[0]) => useTemperatureColour(i), { initialProps: p });
    await waitFor(() => expect(h.result.current?.steps).toEqual(["t1", null]));
    h.rerender({ ...p, paired: false });
    expect(h.result.current).toBeNull();
  });
});
