/** (T1152) The Facts tab a built water page came with: shown, the node itself, while the app's own loads, and put back hidden after; only for its own water and in the app's colours. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { WATER_SCREEN_WORDS } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import { useKeptTab } from "./keptTab";
import { DARK, LIGHT } from "./theme";
import { WaterPartLoading } from "./WaterPageLoading";

/** what the hook gives, drawn at once: Facts wait for nothing */
const keptTab = (...p: Parameters<typeof useKeptTab>) => renderHook(() => useKeptTab(...p)).result.current;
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
  expect(keptTab("info", VEDDER, LIGHT, "metric", { side: "map" })).toBeNull();
  render(keptTab("info", VEDDER, LIGHT, "metric", { side: "facts" })!);
  expect([node().hidden, node().hasAttribute("data-bare")]).toEqual([false, true]);
  cleanup(); render(keptTab("info", VEDDER, LIGHT, "metric")!);
  expect(node().hasAttribute("data-bare")).toBe(false);
});

describe("the Conditions kept beside it", () => {
  const source = { water: () => new Promise(() => {}) } as unknown as WaterSource;
  const waiting = () => render(<WaterPartLoading face="conditions" source={source} item={VEDDER} palette={LIGHT} trouble={null} failed={false} />);
  const kept = () => document.getElementById("kept-conditions")!, after = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  beforeEach(() => {
    vi.useFakeTimers(); vi.advanceTimersByTime(60_000);   // past the clock of the test before (a page's own clock never starts again)
    document.body.insertAdjacentHTML("beforeend", `<div id="kept-conditions" data-item="${VEDDER}" hidden><div data-section="7"><a href="/gauge/G/x">Vedder gauge</a></div></div>`);
  });
  afterEach(() => { vi.useRealTimers(); cleanup(); document.getElementById("kept-conditions")?.remove(); });

  it("do not flash on a quick load: the loading sign stands for 2 s, then they show in their own tab alone, their gauge a link", () => {
    const { unmount } = waiting();
    after(1900);
    expect([kept().hidden, screen.queryAllByLabelText(WATER_SCREEN_WORDS.loading).length > 0]).toEqual([true, true]);
    after(200);
    expect([kept().hidden, node().hidden, kept().querySelector("a")!.hasAttribute("aria-disabled")]).toEqual([false, true, false]);
    unmount();
    expect(kept().hidden).toBe(true);
  });
  it("go on with one clock from the tab's code to its reads, and never leave for the sign once shown; a later visit waits again", () => {
    // as `part()` does it: one component takes the other's place in one commit; `drawn` is what each draw of the second gave
    const drawn: boolean[] = [];
    const Reads = () => { const k = useKeptTab("conditions", VEDDER, LIGHT, "metric", { reach: { section: 7 as SectionId, asked: false } }); drawn.push(k !== null); return k ?? <i>sign</i>; };
    const Tab = ({ code }: { code: boolean }) => (code ? <Reads /> : <WaterPartLoading face="conditions" source={source} item={VEDDER} palette={LIGHT} trouble={null} failed={false} />);
    const early = render(<Tab code={false} />);
    after(1500); early.rerender(<Tab code />);
    expect(kept().hidden).toBe(true);
    after(600);
    expect(kept().hidden).toBe(false);
    early.unmount(); after(5000); drawn.length = 0;
    const late = render(<Tab code={false} />);
    expect(kept().hidden).toBe(true);
    after(2100); late.rerender(<Tab code />); after(200);
    expect([kept().hidden, drawn.includes(false)]).toEqual([false, false]);
  });
  it("are of one reach: never shown for another part or a place pressed on the map", () => {
    const at = (section: number | null, asked: boolean) => {
      const h = renderHook(() => useKeptTab("conditions", VEDDER, LIGHT, "metric", { reach: { section: section as SectionId | null, asked } }));
      after(2100);
      const shown = h.result.current !== null;
      h.unmount(); after(500);
      return shown;
    };
    expect([at(7, false), at(7, true), at(null, false), at(null, true), at(8, true), at(8, false)]).toEqual([true, true, true, false, false, false]);
  });
});

it("a phone's app has none", async () => { expect((await import("./keptTab.native")).useKeptTab()).toBeNull(); });
