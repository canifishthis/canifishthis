/** (T1688) The Key button's bars on the Facts maps are the map's own colours, never the button's. */
import { describe, expect, it } from "vitest";
import { LIGHT } from "../theme";
import { infoLead } from "./keyLead";
import { runStateColour } from "@app/map/colours";
import type { MapColouring } from "./useMapColouring";

describe("infoLead", () => {
  it.each(["light", "dark", "cvd"])("Depth: three of the map's depth steps; Runs: its first three rows (%s)", (theme) => {
    const lead = (picked: "depth" | "runs") => infoLead(picked, {} as MapColouring, LIGHT, theme);
    expect(lead("depth")).toHaveLength(3);
    for (const own of [LIGHT.ink, LIGHT.accent, LIGHT.live]) expect(lead("depth")).not.toContain(own);
    expect(lead("runs")).toEqual((["spawn", "pass", "off"] as const).map((s) => runStateColour(theme, s)));
  });
});
