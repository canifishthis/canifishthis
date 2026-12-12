/**
 * (T1386) The owner's Mapbox switch decides whether a phone map is made at all: held, the plain notice stands in and the
 * Mapbox view is never mounted (so nothing is counted); otherwise the map draws as before.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { mapGuardView } from "@app/core";
import { MapGuardContext } from "./guard";
import { Map } from "./Map.native";

vi.mock("./native/PhoneMap", () => ({ Map: () => <div data-testid="phone-map" /> }));
afterEach(() => { cleanup(); drew.mockClear(); });

const drew = vi.fn();
const withGuard = (a: Parameters<typeof mapGuardView>[0], settled = true) =>
  render(<MapGuardContext.Provider value={{ view: mapGuardView(a), settled, drew }}><Map {...({} as Parameters<typeof Map>[0])} /></MapGuardContext.Provider>);

describe("<Map/> on the phone under the owner's switch", () => {
  it("draws the map at steps 0 and 1, and at step 2 for an install the worker knew", () => {
    for (const a of [null, { step: 0 as const, admitted: true }, { step: 1 as const, admitted: false }, { step: 2 as const, admitted: true }]) {
      withGuard(a); expect(screen.queryByTestId("phone-map")).not.toBeNull(); cleanup();
    }
  });
  it("a drawn map is remembered (so step 2 never takes it); a held or waiting one is not", () => {
    withGuard({ step: 1, admitted: false }); expect(drew).toHaveBeenCalledTimes(1); cleanup(); drew.mockClear();
    withGuard({ step: 3, admitted: true }); withGuard(null, false); withGuard({ step: 2, admitted: false });
    expect(drew).not.toHaveBeenCalled();
  });
  it("held (step 3, or step 2 for a new install): no Mapbox view is made; the paused card is the screens' (ui-native)", () => {
    for (const a of [{ step: 3 as const, admitted: true }, { step: 2 as const, admitted: false }]) {
      const { container } = withGuard(a);
      expect(screen.queryByTestId("phone-map")).toBeNull();
      expect(container.textContent).toBe("");
      cleanup();
    }
  });
  it("before the first answer of a new install nothing is drawn yet", () => {
    withGuard(null, false);
    expect(screen.queryByTestId("phone-map")).toBeNull();
  });
});
