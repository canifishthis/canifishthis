/**
 * (T1687) THE OPEN KEY AND THE MAP'S CONTROLS NEVER SHARE A PLACE: the notices' strip counts as a top control, the small Layers button starts under the web's 44 px + / −. (The key's own room: `shell/MapCard.test.tsx`; their hard shadow: `tools/map-credits.test.ts`.)
 */
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { LIGHT } from "./theme";
import { MapGroundProvider } from "./shell/MapGround";
import { MapLayersMini, MINI_LAYERS_SIZE } from "./shell/MapLayersMini";
import { topControlsFoot } from "./shell/mapRoom";

afterEach(cleanup);

it("the controls end under the lowest of the scale, the rail and a notice that is up", () => {
  expect([topControlsFoot(140, 157), topControlsFoot(140, 157, 217), topControlsFoot(140, 157, 0)]).toEqual([157, 217, 157]);
});

it("the web's small Layers button starts 8 px under the + / − stack, on its right edge; alone it is at the top", () => {
  const ground = { open: () => {} } as never;
  const box = (belowZoom: boolean) => {
    render(<MapGroundProvider value={ground}><MapLayersMini palette={LIGHT} belowZoom={belowZoom} /><Text>x</Text></MapGroundProvider>);
    const s = getComputedStyle(screen.getByTestId("map-layers-mini")); cleanup();
    return [s.top, s.right];
  };
  expect([box(true), box(false), MINI_LAYERS_SIZE]).toEqual([["107px", "16px"], ["16px", "16px"], 28]);
});
