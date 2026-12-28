/** (T1929) The page of a tapped water that is still being looked up: the fish, one tab, and the ways out. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { WaterOpening } from "./WaterOpening";
import { SPINNER_TIMING } from "../LoadingState";
import { LIGHT } from "../theme";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("(T1929) a water being looked up", () => {
  it("the fish, the tab it opens on, and ×, ‹ and Escape, each of which drops the look-up", () => {
    const close = vi.fn();
    render(<WaterOpening opening={{ view: "conditions" }} exit={{ back: "Map", close: "Close, back to Map" }} onClose={close} palette={LIGHT} />);
    act(() => { vi.advanceTimersByTime(SPINNER_TIMING.showAfterMs); });
    expect(screen.getByLabelText("Loading this water")).toBeTruthy();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Conditions"]);
    fireEvent.click(screen.getByLabelText("Close, back to Map"));
    fireEvent.click(screen.getByTestId("water-back"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(close).toHaveBeenCalledTimes(3);
  });
});
