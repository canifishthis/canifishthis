/** (T2000) The rail's bullseye while the phone looks for the place, drawn with the app's real spinner. */
import { act, cleanup, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MY_LOCATION } from "@app/core";
import { SPINNER_TIMING } from "./LoadingState";
import { MapRail } from "./MapRail";
import { LIGHT } from "./theme";

it("(T2000) the fish swims round the bullseye while the phone looks for the place, not for a quick answer", () => {
  vi.useFakeTimers();
  try {
    const me = { on: false, following: false, busy: true, notice: null, press: () => {}, dismiss: () => {} };
    const seen = () => [!!screen.queryByLabelText("Finding your location"), screen.getByLabelText(MY_LOCATION.label).getAttribute("aria-busy")];
    const { rerender } = render(<MapRail palette={LIGHT} onLayers={() => {}} me={me} />);
    expect(seen()).toEqual([false, "true"]);
    act(() => { vi.advanceTimersByTime(SPINNER_TIMING.showAfterMs); });
    expect(seen()).toEqual([true, "true"]);
    rerender(<MapRail palette={LIGHT} onLayers={() => {}} me={{ ...me, busy: false, on: true }} />);
    act(() => { vi.advanceTimersByTime(SPINNER_TIMING.holdMs); });
    expect(screen.queryByLabelText("Finding your location")).toBeNull();
  } finally { vi.useRealTimers(); cleanup(); }
});
