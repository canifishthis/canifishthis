/**
 * (T1687) THE OPEN KEY AND THE MAP'S CONTROLS NEVER SHARE A PLACE: a desktop's key with no card beside it is capped too (it said 0, read as
 * "no card"), the notices' strip counts as a top control, the small Layers button starts under the web's 44 px + / −. (Their hard shadow: `tools/map-credits.test.ts`.)
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { LIGHT } from "./theme";
import { MapGroundProvider } from "./shell/MapGround";
import { MapLayersMini, MINI_LAYERS_SIZE } from "./shell/MapLayersMini";
import { KeyOver, KeyRoomContext, keyCardMax, topControlsFoot } from "./shell/FootLine";

afterEach(cleanup);

it("a card that adds nothing to the foot is capped; no card is not", () => {
  expect([keyCardMax(400, 90, -8), keyCardMax(400, 90, 0), keyCardMax(400, 90, null), keyCardMax(undefined, 90, 0)])
    .toEqual([400 - 98 - 8, 400 - 90 - 8, undefined, undefined]);
});

it("the foot says null with no card and again once it is gone", () => {
  const said = vi.fn(), at = (card?: React.ReactNode) => <KeyRoomContext.Provider value={{ onOver: said }}><KeyOver card={card} /></KeyRoomContext.Provider>;
  const r = render(at());
  expect(said.mock.calls.at(-1)).toEqual([null]);
  said.mockClear();
  act(() => r.unmount());
  expect(said.mock.calls).toEqual([[null]]);
});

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
