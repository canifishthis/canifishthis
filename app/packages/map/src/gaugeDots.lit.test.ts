/** (T1556) The tapped gauge dot's ring: a layer over the gauges source for the one feature carrying `lit`, in the selection ink. */
import { describe, expect, it } from "vitest";
import { resolveTheme } from "./style";
import { GAUGE_LIT_RING_R, GAUGE_LIT_RING_W, gaugeLayers } from "./gaugeDots";

describe("(T1556) the lit gauge dot", () => {
  const layers = gaugeLayers("light", { gauges: "standing" }, resolveTheme("light")["color.outside"] as string) as { id: string; source: string; filter: unknown[]; paint: Record<string, unknown> }[];
  const ids = layers.map((l) => l.id);
  it("a ring layer sits between the dot and its label, on the gauges source", () => {
    expect(ids).toEqual(["gauge-dot", "gauge-dot-lit", "gauge-room", "gauge-label"]);
    expect(layers[1]?.source).toBe("gauges");
  });
  it("it draws only the feature carrying lit: true, an open ring in the selection ink, wider than the dot", () => {
    const ring = layers.find((l) => l.id === "gauge-dot-lit");
    if (!ring) throw new Error("no gauge-dot-lit layer");
    expect(JSON.stringify(ring.filter)).toContain('["==",["get","lit"],true]');
    expect(ring.paint["circle-stroke-color"]).toBe(resolveTheme("light")["color.highlight"]);
    expect(ring.paint["circle-opacity"]).toBe(0);                     // an open ring: no fill
    expect(ring.paint["circle-radius"]).toBe(GAUGE_LIT_RING_R);
    expect(GAUGE_LIT_RING_R - GAUGE_LIT_RING_W / 2).toBeGreaterThan(5 + 2);   // clear of the dot and its 2 px paper stroke
    expect(ring.paint["circle-stroke-width"]).toBe(GAUGE_LIT_RING_W);
  });
});
