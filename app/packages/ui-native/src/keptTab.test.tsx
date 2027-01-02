/** (T1152) The Facts tab a built water page came with: shown, the node itself, while the app's own loads, and put back hidden after; only for its own water and in the app's colours. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ItemId, WaterSource } from "@app/data";
import { keptInfo } from "./keptTab";
import { DARK, LIGHT } from "./theme";
import { WaterPartLoading } from "./WaterPageLoading";

const VEDDER = "gnis:3062" as ItemId;
const node = () => document.getElementById("kept-info")!;
let dark = false;
beforeEach(() => {
  dark = false;
  vi.stubGlobal("matchMedia", () => ({ matches: dark, addEventListener() {}, removeEventListener() {} }));
  document.body.insertAdjacentHTML("beforeend", `<div id="kept-info" data-item="${VEDDER}" hidden inert><div>Length 12 km</div></div>`);
});
afterEach(() => { cleanup(); document.getElementById("kept-info")?.remove(); vi.unstubAllGlobals(); });

it("stands in the Facts tab while its code comes, and is back in the page, hidden, when the tab goes on", () => {
  const source = { water: () => new Promise(() => {}) } as unknown as WaterSource;
  const { unmount } = render(<WaterPartLoading face="info" source={source} item={VEDDER} palette={LIGHT} trouble={null} failed={false} />);
  expect([screen.getByTestId("kept-info").contains(node()), node().hidden, node().textContent]).toEqual([true, false, "Length 12 km"]);
  unmount();
  expect([node().parentElement, node().hidden, node().textContent]).toEqual([document.body, true, "Length 12 km"]);
});

it("is not shown for another water, for no water, or in colours the app is not in", () => {
  expect([keptInfo("gnis:1" as ItemId, LIGHT), keptInfo(null, LIGHT), keptInfo(VEDDER, DARK)]).toEqual([null, null, null]);
  dark = true;
  expect([keptInfo(VEDDER, LIGHT), keptInfo(VEDDER, DARK) !== null]).toEqual([null, true]);
});

it("in a wide window it stands in the facts half alone, without the map over it", () => {
  expect(keptInfo(VEDDER, LIGHT, "map")).toBeNull();
  render(keptInfo(VEDDER, LIGHT, "facts")!);
  expect([node().hidden, node().hasAttribute("data-bare")]).toEqual([false, true]);
  cleanup(); render(keptInfo(VEDDER, LIGHT)!);
  expect(node().hasAttribute("data-bare")).toBe(false);
});

it("a phone's app has none", async () => { expect((await import("./keptTab.native")).keptInfo()).toBeNull(); });
