/**
 * (T731, owner 2026-11-14: "When you are in the navigate section view and you click upstream or downstream it is like
 * menus briefly close at bottom and cause a flash of a resize then rerender") A STEP ON A WATER'S MAP CHANGES THE BAR IN
 * PLACE, through the real Shell on the regs fixture release. ▼ from the Chilliwack's mouth part goes on into the Vedder
 * (`onCross`: a water whose group is not read yet) and ▲ comes back; a step inside one water (the Coquitlam) is the
 * plain case. A step into another water asks first (T1483, "Go to <water>?"): the test presses Go. Across every step: no
 * element of the bar (the steps, "Show regulations", the bar itself) is ever
 * removed — the same DOM nodes throughout, so the same block at the same height — the loading line is never drawn, the
 * map is never remounted and is never handed an empty part or another inset, and the water's page (its back row, the
 * Map view) stays mounted. Before the fix the cross drew the bar's loading state for the read: every control removed,
 * a spinner in their place, then all of it back.
 *
 * The map renderer is a stub recording what it is handed (no WebGL in jsdom); a MutationObserver sees every node the
 * DOM loses, whatever React batched.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useEffect } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeReleaseSource } from "@app/data/release";
import type { ItemId } from "@app/data";
import { partName, partWhere, placeLine } from "@app/core";
import { loadWaterGroup, openRegsStore } from "@app/data/regs";
import { HOME, openWater, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

const map = { mounts: 0, unmounts: 0, handed: [] as { fit: string | null; lit: number; insetTop: unknown; insetBottom: unknown }[] };
vi.mock("./MapScreen", () => ({
  MapScreen: (p: { fit?: { key: string } | null; highlight?: readonly unknown[]; insetTop?: number; insetBottom?: number }) => {
    useEffect(() => { map.mounts++; return () => { map.unmounts++; }; }, []);
    map.handed.push({ fit: p.fit?.key ?? null, lit: p.highlight?.length ?? 0, insetTop: p.insetTop, insetBottom: p.insetBottom });
    return <Text testID="map">map</Text>;
  },
}));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");

afterEach(() => { cleanup(); map.mounts = 0; map.unmounts = 0; map.handed.length = 0; });
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});

/** The bar and the page around it: none of these may ever leave the DOM during a step. */
const KEPT = ["water-map-bar", "water-map-step-down", "water-map-step-up",
              "water-map-regs", "water-map", "water-back"] as const;
/** (T1483) the place the title says for a group's part: "From A to B" by its ends, the water's own line for a water of one part */
const placeOf = (g: Parameters<typeof partName>[0], i: number) => g.parts.length === 1 ? partWhere(g, i) : placeLine(partName(g, i));
const settle = () => act(() => new Promise((r) => setTimeout(r, 300)));

// (T1483) the title says the part's place only under a water's name, so the water is named from the release itself
async function stepsDraw(init: Route, steps: readonly ("up" | "down")[]) {
  const lined = openRegsFixtureWithLines();
  render(
    <GestureHandlerRootView>
      <Shell source={makeReleaseSource(lined)} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             loader={lined} tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={init} />
    </GestureHandlerRootView>);
  await waitFor(() => expect(screen.getByTestId("water-place")).toBeTruthy(), { timeout: 20_000 });
  await settle();
  const nodes = KEPT.map((id) => screen.getByTestId(id));
  const mounted = map.mounts;
  map.handed.length = 0;
  const lost: string[] = [];
  let loadingDrawn = false;
  // (T750) a chooser (or any card over the map) opened by a step: never
  let dialogs = 0;
  const ids = (n: Node) => (n instanceof Element
    ? [n.getAttribute("data-testid"), ...[...n.querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid"))] : []);
  const seen = new MutationObserver((recs) => {
    for (const r of recs) {
      for (const n of r.removedNodes) lost.push(...ids(n).filter((i): i is string => !!i && (KEPT as readonly string[]).includes(i)));
      for (const n of r.addedNodes) {
        if (ids(n).includes("water-map-status")) loadingDrawn = true;
        // (T1483) the leave sheet a step into another water opens is asked for; any other card over the map is not
        if (n instanceof Element && (n.matches("[role=dialog]") || n.querySelector("[role=dialog]")) && !ids(n).includes("water-map-leave")) dialogs += 1;
      }
    }
  });
  seen.observe(document.body, { childList: true, subtree: true });
  const places: string[] = [];
  const asked: boolean[] = [];
  for (const dir of steps) {
    await act(async () => { fireEvent.click(screen.getByTestId(`water-map-step-${dir}`)); });
    await settle();
    // (T1483) a step into another water asks first: nothing has moved until Go
    const ask = screen.queryByTestId("water-map-leave");
    asked.push(ask !== null);
    if (ask) {
      await act(async () => { fireEvent.click(screen.getByTestId("water-map-leave-go")); });
      await settle();
    }
    places.push(screen.getByTestId("water-place").textContent ?? "");
  }
  dialogs += screen.queryAllByRole("dialog").filter((d) => !d.querySelector("[data-testid=water-map-leave]")).length;
  seen.disconnect();
  return {
    places, asked, lost, loadingDrawn, dialogs,
    sameNodes: KEPT.filter((id, i) => screen.getByTestId(id) !== nodes[i]),
    remounted: { mounts: map.mounts - mounted, unmounts: map.unmounts },
    // every render of the map during the steps: always a part framed and lit, the insets never moved
    unlit: map.handed.filter((h) => h.fit === null || h.lit === 0).length,
    insets: [...new Set(map.handed.map((h) => `${h.insetTop}/${h.insetBottom}`))],
  };
}

describe("(T731) a step on a water's map changes the bar in place", () => {
  it("▼ from the Chilliwack into the Vedder, then ▲ back: the bar, the map and the page stay; the loading line is never drawn", async () => {
    const store = await openRegsStore(openRegsFixtureWithLines());
    const [chw, vedder] = [await loadWaterGroup(store, "gnis:8634"), await loadWaterGroup(store, "gnis:3062")];
    const out = await stepsDraw(reduce(HOME, openWater({ item: "gnis:8634" as ItemId, part: 0, view: "map" })), ["down", "up"]);
    expect(out).toEqual({
      // (T768) the places come from each water's own group: the Vedder's top part, the Chilliwack's first
      places: [placeOf(vedder, vedder.parts.length - 1), placeOf(chw, 0)], asked: [true, true], lost: [], loadingDrawn: false, dialogs: 0, sameNodes: [], remounted: { mounts: 0, unmounts: 0 }, unlit: 0,
      insets: [out.insets[0]],
    });
  });

  it("▲ then ▼ inside one water (the Coquitlam): the same", async () => {
    const coq = await loadWaterGroup(await openRegsStore(openRegsFixtureWithLines()), "gnis:19986");
    const out = await stepsDraw(reduce(HOME, openWater({ item: "gnis:19986" as ItemId, part: 1, view: "map" })), ["up", "down"]);
    expect(out).toEqual({
      places: [placeOf(coq, 1), placeOf(coq, 0)], asked: [false, false], lost: [], loadingDrawn: false, dialogs: 0, sameNodes: [], remounted: { mounts: 0, unmounts: 0 }, unlit: 0,
      insets: [out.insets[0]],
    });
  });

  // (T750, owner 2026-11-14 on the Skeena's part 2 of 18: "it gives a branching option. we should only have up or
  // downastream that access all components") ▲ from the Skeena's lowest part past the Ecological Reserve, where the
  // marks fork (the main stem and the km-less side channel), and back: one part per press, the parts list's order, and
  // no chooser ever opens
  it("(T750) ▲ up the Skeena past its fork and ▼ back: one part per press, no chooser", async () => {
    // (T768) no part count and no part name typed (r-46e4355a7277 made it 21 parts from 18 and ended the run above
    // the Exchamsiks at the Lakelse; the next cut moves them again): the walk is the water's own group, from its lowest
    // part four entries up and back. What makes it THE FORK is held by the ends: the second entry is the Ecological
    // Reserve, the fourth the km-less side channel (no ends: T1140, owner 2026-11-25 17:31, said by the release's own
    // words for it, "Side channel (…)"; since T1199 (PR 391, the 0.10.0 cut) the cut puts it inside the Reserve: its low end
    // is the Reserve's "inside" token and it is named by the area it lies inside)
    const g = await loadWaterGroup(await openRegsStore(openRegsFixtureWithLines()), "gnis:2936");
    expect([g.parts[1]!.lo, g.parts[3]!.lo, partName(g, 3), g.parts.length > 5])
      .toEqual(["area:SKEENA RIVER ECOLOGICAL RESERVE@km63.5", "near:inside:area:SKEENA RIVER ECOLOGICAL RESERVE",
                "Side channel inside Skeena River Eco Reserve", true]);
    const out = await stepsDraw(reduce(HOME, openWater({ item: "gnis:2936" as ItemId, part: g.parts[0]!.partIx, view: "map" })),
                                ["up", "up", "up", "up", "down", "down", "down", "down"]);
    const walk = [1, 2, 3, 4, 3, 2, 1, 0];
    expect(out).toEqual({
      // the title says a part's place ("From A to B"; the side channel inside the Reserve is "Inside Skeena River Eco Reserve")
      places: walk.map((i) => placeOf(g, i)), asked: walk.map(() => false),
      lost: [], loadingDrawn: false, dialogs: 0, sameNodes: [], remounted: { mounts: 0, unmounts: 0 }, unlit: 0,
      insets: [out.insets[0]],
    });
  }, 60_000);
});
