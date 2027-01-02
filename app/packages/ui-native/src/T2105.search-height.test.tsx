/** (T2105, owner 2026-12-28 "Yes, fix it") Beside the map the search list keeps its height after a pick; an upright phone or tablet keeps its half list. */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext, NO_PICK, type SearchSession } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./motion", async (orig) => ({ ...(await orig<typeof import("./motion")>()), useReducedMotion: () => true }));
const { SearchSheet } = await import("./SearchSheet");
afterEach(cleanup);

/** how far down the list's sheet stands after a pick, px (jsdom lays nothing out, so the sheet's height is told to its layout listener) */
async function dropped(width: number, height: number) {

  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: width });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: height });
  window.dispatchEvent(new Event("resize"));
  const session = { size: "half", busy: false, text: "", hits: [], results: { waters: [], places: [], pointers: [], query: "" } } as unknown as SearchSession;
  render(<LayoutWidthContext.Provider value={width}>
    <SearchSheet open top={60} palette={LIGHT} session={session} pick={NO_PICK} onAct={() => {}} onOpenWater={() => {}} onClose={() => {}}
                 statusIndex={null} source={makeFixtureSource()} />
  </LayoutWidthContext.Provider>);
  const sheet = screen.getByTestId("search-sheet-half") as unknown as { __reactLayoutHandler?: (e: unknown) => void };
  sheet.__reactLayoutHandler?.({ nativeEvent: { layout: { x: 0, y: 0, width: 434, height: 700 } } });
  await new Promise((r) => setTimeout(r, 50));
  const y = Number(/translateY\(([\d.]+)px\)/.exec(screen.getByTestId("search-sheet-half").style.transform)?.[1] ?? 0);
  cleanup();
  return y;
}

it("a pick lowers the list only where it covers the map", async () => {
  const seen: Record<string, number> = {};
  for (const [w, h] of [[1280, 800], [1100, 1300], [900, 700], [844, 390], [1032, 1376], [820, 1180], [390, 844]] as const) seen[`${w}x${h}`] = await dropped(w, h);
  expect(seen).toEqual({ "1280x800": 0, "1100x1300": 0, "900x700": 0, "844x390": 0, "1032x1376": 315, "820x1180": 315, "390x844": 315 });
});
