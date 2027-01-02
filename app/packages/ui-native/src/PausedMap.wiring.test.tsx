/** (T1386) The paused card is wired where a phone map is drawn: held, MiniMap shows it (step 2 / step 3 words) and the Key chip is gone; not held, the map. */
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { mapGuardView } from "@app/core";
import { MapGuardContext } from "@app/map";
import { MiniMap } from "./MiniMap";
import { KeyBar } from "./shell/MapCard";
import { useMapKey } from "./shell/MapKey";
import { LIGHT } from "./theme";

vi.mock("@app/map", async (orig) => ({ ...(await orig<typeof import("@app/map")>()), Map: () => <div data-testid="the-map" /> }));
afterEach(cleanup);

const guard = (a: Parameters<typeof mapGuardView>[0], ui: ReactNode, settled = true) =>
  render(<MapGuardContext.Provider value={{ view: mapGuardView(a), settled, drew: () => {} }}>{ui}</MapGuardContext.Provider>);
const mini = <MiniMap at={{} as never} palette={LIGHT} theme="light" camera={{ lat: 50, lon: -120, zoom: 8 }} height={200} />;
const KeyAlone = () => { const k = useMapKey(); return <KeyBar palette={LIGHT} parts={[{ colour: LIGHT.ink, word: "w" }]} open={k.open} toggle={k.toggle} />; };

describe("(T1386) the paused card, wired", () => {
  it("step 3: the card says the map is paused, in place of the map", () => {
    guard({ step: 3, admitted: true }, mini);
    expect(screen.queryByTestId("the-map")).toBeNull();
    expect(screen.getByTestId("map-paused-title").textContent).toBe("The map is paused.");
  });
  it("(T1537) the small map says only the title line; the full card keeps three", () => {
    guard({ step: 3, admitted: true }, mini);
    expect(screen.queryByTestId("map-paused-why")).toBeNull();
    expect(screen.queryByTestId("map-paused-still")).toBeNull();
  });
  it("step 2, an install with none: the card's first line changes", () => {
    guard({ step: 2, admitted: false }, mini);
    expect(screen.getByTestId("map-paused-title").textContent).toBe("This app has no map for now.");
  });
  it("not held (steps 0, 1, 2 with a map, no answer): the map, no card", () => {
    for (const a of [null, { step: 0 as const, admitted: true }, { step: 1 as const, admitted: false }, { step: 2 as const, admitted: true }]) {
      guard(a, mini);
      expect(screen.queryByTestId("the-map")).not.toBeNull();
      expect(screen.queryByTestId("map-paused")).toBeNull();
      cleanup();
    }
  });
  it("the Key button is hidden while the map is held, and shown when it is not", () => {
    guard({ step: 3, admitted: true }, <KeyAlone />);
    expect(screen.queryByTestId("map-key-chip")).toBeNull();
    cleanup();
    guard({ step: 1, admitted: true }, <KeyAlone />);
    expect(screen.queryByTestId("map-key-chip")).not.toBeNull();
  });
});
