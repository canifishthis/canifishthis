/**
 * (T1189, "S1, slimmer") THE MAP'S FAMILY REACHES THE CARD: `WaterScreen family="salmon"` puts the Salmon line before the Trout & char
 * line on the Rules tab, the other way round for "standard", and no `family` (a screen mounted alone) leaves the tab as it was. A
 * salmon card still coming draws its line and keeps its place, so landing moves nothing; a failed one is said on the line and keeps
 * its Try again.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { SalmonFacts } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openRegsFixture } from "@app/data/release/node";
import { WaterScreen } from "./WaterScreen";
import { LIGHT } from "./theme";

afterEach(cleanup);
const LOADED = { timeout: 20_000 } as const;
const all = (v: number) => [[0, v], [0, v], [0, v], [0, v], [0, v]];
const FACTS: SalmonFacts = {
  handles: "0".repeat(16), chains: 2, chainOf: () => 1,
  payload: {
    format: "salmon/1", credit: "Fisheries and Oceans Canada (DFO)", default: 0,
    regions: { "2": { name: "Lower Fraser", asof: "2026-08-28", url: "https://example/2", shared: [], sizes: [] } },
    verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }, { s: "open", t: "4 per day (Sep 1–Dec 31)" }],
    gears: [], chains: [{ r: [], w: "", l: [], sp: all(0), g: [0, -1], m: [0, 3] }, { r: ["2"], w: "Chilliwack River", l: [], sp: all(1), g: [0, -1], m: [0, 3] }],
    unmapped: [],
  },
} as unknown as SalmonFacts;
function withSalmon(salmon: () => Promise<SalmonFacts | null>): ReleaseLoader {
  const live = openRegsFixture();
  return Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
    manifest: { ...live.manifest, files: { ...live.manifest.files, salmon: { url: "salmon.bin.gz" } } },
    salmon, method: async () => null, access: async () => null,
  });
}
const screenOf = (loader: ReleaseLoader, family?: "standard" | "salmon") =>
  <WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} glance family={family}
               loader={loader} day={new Date(2026, 9, 10, 12)} part={0} />;
const lineOrder = () => [...document.querySelectorAll("[data-testid^='family-line:']")].map((e) => e.getAttribute("data-testid"));
const blocks = () => [...document.querySelectorAll("[data-testid='family-lines'],[data-testid='salmon-block'],[data-testid='salmon-wait'],[data-testid='keep-strip'],[data-testid='family-fold']")]
  .map((e) => e.getAttribute("data-testid")!.replace("salmon-wait", "salmon-block"));

describe("<WaterScreen family> the map's family reaches the card", () => {
  it("salmon: the Salmon line before the Trout & char line", async () => {
    render(screenOf(withSalmon(async () => FACTS), "salmon"));
    await waitFor(() => expect(screen.getByTestId("family-lines")).toBeTruthy(), LOADED);
    expect(lineOrder()).toEqual(["family-line:salmon", "family-line:standard"]);
  }, 30_000);
  it("standard: the other way round", async () => {
    render(screenOf(withSalmon(async () => FACTS), "standard"));
    await waitFor(() => expect(screen.getByTestId("family-lines")).toBeTruthy(), LOADED);
    expect(lineOrder()).toEqual(["family-line:standard", "family-line:salmon"]);
  }, 30_000);
  it("no family: both blocks, no lines", async () => {
    render(screenOf(withSalmon(async () => FACTS)));
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), LOADED);
    await waitFor(() => expect(screen.getByTestId("glance:salmon")).toBeTruthy(), LOADED);
    expect(screen.queryByTestId("family-lines")).toBeNull();
  }, 30_000);
  it("coming, then landed: the elements stand in the same order, the line says checking until it lands", async () => {
    let land!: (f: SalmonFacts) => void;
    render(screenOf(withSalmon(() => new Promise<SalmonFacts>((res) => { land = res; })), "salmon"));
    await waitFor(() => expect(screen.getByTestId("family-lines")).toBeTruthy(), LOADED);
    expect(screen.getByTestId("family-line:salmon").textContent).toBe("Salmon: checking…");
    const coming = blocks();
    await act(async () => { land(FACTS); });
    await waitFor(() => expect(screen.getByTestId("family-line:salmon").textContent).not.toContain("checking"), LOADED);
    expect(blocks()).toEqual(coming);
  }, 30_000);
  it("failed: said on the line, the face and its Try again stay", async () => {
    render(screenOf(withSalmon(async () => { throw new Error("salmon: damaged"); }), "salmon"));
    await waitFor(() => expect(screen.getByTestId("family-line:salmon").textContent).toBe("Salmon: couldn’t load"), LOADED);
    await waitFor(() => expect(screen.getByTestId("salmon-pending")).toBeTruthy(), LOADED);
  }, 30_000);
});
