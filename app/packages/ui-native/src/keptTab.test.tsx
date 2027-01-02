/** (T1152) The Facts tab a built water page came with: shown, the node itself, while the app's own loads, and put back hidden after; only for its own water and in the app's colours. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ItemId, WaterSource } from "@app/data";
import { keptTab } from "./keptTab";
import { DARK, LIGHT } from "./theme";
import { WaterPartLoading } from "./WaterPageLoading";

const VEDDER = "gnis:3062" as ItemId;
const node = () => document.getElementById("kept-info")!;
let dark = false;
beforeEach(() => {
  dark = false;
  vi.stubGlobal("matchMedia", () => ({ matches: dark, addEventListener() {}, removeEventListener() {} }));
  document.body.insertAdjacentHTML("beforeend", `<div id="kept-info" data-item="${VEDDER}" hidden><div>Length 12 km</div><button></button></div>`);
});
afterEach(() => { cleanup(); document.getElementById("kept-info")?.remove(); vi.unstubAllGlobals(); });

it("stands in the Facts tab while its code comes, and is back in the page, hidden, when the tab goes on", () => {
  const source = { water: () => new Promise(() => {}) } as unknown as WaterSource;
  const { unmount } = render(<WaterPartLoading face="info" source={source} item={VEDDER} palette={LIGHT} trouble={null} failed={false} />);
  expect([screen.getByTestId("kept-info").contains(node()), node().hidden, node().textContent]).toEqual([true, false, "Length 12 km"]);
  unmount();
  expect([node().parentElement, node().hidden, node().textContent]).toEqual([document.body, true, "Length 12 km"]);
});

it("can be read and scrolled but not pressed, and a slow line still says so and offers to try again", () => {
  const source = { water: () => new Promise(() => {}) } as unknown as WaterSource;
  render(<WaterPartLoading face="info" source={source} item={VEDDER} palette={LIGHT} trouble={<p>Try again</p>} failed={false} />);
  const b = node().querySelector("button")!;
  expect([node().hasAttribute("inert"), b.tabIndex, b.getAttribute("aria-disabled")]).toEqual([false, -1, "true"]);
  expect([node().hidden, screen.queryByText("Try again") !== null]).toEqual([false, true]);
});

it("is not shown for another water, for no water, or in colours or units the app is not in", () => {
  expect([keptTab("info", "gnis:1" as ItemId, LIGHT, "metric"), keptTab("info", null, LIGHT, "metric"), keptTab("info", VEDDER, DARK, "metric")]).toEqual([null, null, null]);
  expect(keptTab("info", VEDDER, LIGHT, "imperial")).toBeNull();
  dark = true;
  expect([keptTab("info", VEDDER, LIGHT, "metric"), keptTab("info", VEDDER, DARK, "metric") !== null]).toEqual([null, true]);
});

it("in a wide window it stands in the facts half alone, without the map over it", () => {
  expect(keptTab("info", VEDDER, LIGHT, "metric", "map")).toBeNull();
  render(keptTab("info", VEDDER, LIGHT, "metric", "facts")!);
  expect([node().hidden, node().hasAttribute("data-bare")]).toEqual([false, true]);
  cleanup(); render(keptTab("info", VEDDER, LIGHT, "metric")!);
  expect(node().hasAttribute("data-bare")).toBe(false);
});

it("the Conditions kept beside it stand in the Conditions tab alone, and their gauge can be opened", () => {
  document.body.insertAdjacentHTML("beforeend", `<div id="kept-conditions" data-item="${VEDDER}" hidden><a href="/gauge/G/x">Vedder gauge</a></div>`);
  const source = { water: () => new Promise(() => {}) } as unknown as WaterSource, kept = document.getElementById("kept-conditions")!;
  const { unmount } = render(<WaterPartLoading face="conditions" source={source} item={VEDDER} palette={LIGHT} trouble={null} failed={false} />);
  expect([kept.hidden, node().hidden, kept.querySelector("a")!.hasAttribute("aria-disabled")]).toEqual([false, true, false]);
  unmount();
  expect(kept.hidden).toBe(true);
  kept.remove();
});

it("a phone's app has none", async () => { expect((await import("./keptTab.native")).keptTab()).toBeNull(); });
