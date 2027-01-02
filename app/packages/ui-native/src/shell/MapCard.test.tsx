/** (T2197) The one card at the foot of the maps: the key in the same corner, what it opens over its own button, and how high that may be. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { creditsRowHeight } from "@app/map";
import { STOCKING_WORDS } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "../theme";
import { endsThatFit, KeyBar, MapCard, type MapCardPopup } from "./MapCard";
import { KeyRoomContext, type KeyRoom } from "./mapRoom";

afterEach(cleanup);
const lay = (el: Element | null, height: number) => act(() => (el as unknown as { __reactLayoutHandler: (e: object) => void }).__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height } } }));
const key: MapCardPopup = { title: "Key", onShut: () => {}, body: <Text>rows</Text>, foot: <Text>all</Text> };
const card = (popup: MapCardPopup | null, room: KeyRoom = {}, width = 390) => (
  <LayoutWidthContext.Provider value={width}><KeyRoomContext.Provider value={room}>
    <MapCard palette={LIGHT} testID="card" popup={popup} bar={<KeyBar palette={LIGHT} parts={[{ colour: LIGHT.ink }]} open={!!popup} toggle={() => {}} />}><Text>menu</Text></MapCard>
  </KeyRoomContext.Provider></LayoutWidthContext.Provider>);

describe("what the card opens", () => {
  it("has its heading and a cross, over the card, which stays as it is", () => {
    const shut = vi.fn(), r = render(card(null));
    expect([screen.queryByTestId("map-popup"), screen.getByTestId("card").textContent]).toEqual([null, "menuKey"]);
    r.rerender(card({ ...key, onShut: shut }));
    expect([screen.getByTestId("map-popup").textContent, screen.getByTestId("card").textContent]).toEqual(["Keyrowsall", "menuKey"]);
    fireEvent.click(screen.getByTestId("map-popup-close"));
    expect(shut).toHaveBeenCalledTimes(1);
  });
  it("is as high as the map leaves over the key's row: the key past what stands at the left, a list under it", () => {
    const room = { overBar: 300, overKey: 400 }, most = (p: MapCardPopup) => { render(card(p, room)); const h = parseFloat(screen.getByTestId("map-popup").style.maxHeight); cleanup(); return h; };
    const base = Math.floor(creditsRowHeight() - 10 - 1.5);
    expect([most(key), most({ ...key, list: true }), most({ ...key, list: true, above: 100 })]).toEqual([400 + base, 300 + base, 200 + base]);
  });
  it("in a low map its foot scrolls with its rows, so that a row is left to see", () => {
    const inside = (overKey: number) => { render(card(key, { overBar: 60, overKey })); const t = screen.getByTestId("map-key-scroll").textContent; cleanup(); return t; };
    expect([inside(400), inside(150)]).toEqual(["rows", "rowsall"]);
  });
  // MUTATION: telling the popup's own height made the foot and the key measure each other without end, which closed the app on the iPhone
  it("tells what it adds to the foot, not its own height, and null once it is shut", () => {
    const onOver = vi.fn(), onBody = vi.fn(), r = render(card(key, { overBar: 400, overKey: 400, onOver, onBody }));
    lay(screen.getByTestId("card").firstElementChild, 100);
    lay(screen.getByTestId("map-popup-room"), 360);
    expect(onOver.mock.calls.at(-1)).toEqual([360 - 102]);
    lay(screen.getByTestId("card"), 160);
    expect(onBody.mock.calls.at(-1)).toEqual([170]);
    r.rerender(card(null, { overBar: 400, overKey: 400, onOver, onBody }));
    expect(onOver.mock.calls.at(-1)).toEqual([null]);
  });
});

it("the words along the bar are whole or not there: where five do not fit, the first and the last", () => {
  expect([260, 200].map((room) => endsThatFit(STOCKING_WORDS.scale, room, 12.48))).toEqual([["Now", "4 months", "1 year", "3 years", "10 years"], ["Now", "10 years"]]);
  expect(endsThatFit(["0 m", "200+ m"], 10, 12)).toEqual(["0 m", "200+ m"]);
});
