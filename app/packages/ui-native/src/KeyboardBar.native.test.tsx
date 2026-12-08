/**
 * (T1426 items 1-2) THE KEYBOARD BAR'S PLACE IN THE PAGE TAKES NO TOUCH. On the iPhone React Native lays the bar's
 * `InputAccessoryView` out `position: absolute` at the top-left of its parent, screen-wide and bar-high, and that empty box took
 * the taps meant for step 3's Today / Yesterday / 2 days ago (the test bed's `t1426` item 2: the touch's target was the bar's
 * box). The phone's hit test is the simulator's; what is pinned here is the holder the bar now sits in: no size, no touch,
 * and the bar itself still handed to iOS whole (its id, its children).
 *
 * MUTATION PIN: rendering the `InputAccessoryView` without the holder (as before T1426) fails "sits in a holder that takes no
 * touch and no room".
 */
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LIGHT } from "./theme";

vi.mock("react-native", async (orig) => {
  const rn = await orig<Record<string, unknown>>();
  const View = ({ children, testID, pointerEvents, style }: { children?: ReactNode; testID?: string; pointerEvents?: string; style?: object }) =>
    createElement("div", { "data-testid": testID, "data-pointer-events": pointerEvents ?? "auto", "data-style": JSON.stringify(style ?? {}) }, children);
  const InputAccessoryView = ({ children, nativeID }: { children?: ReactNode; nativeID?: string }) =>
    createElement("section", { "data-native-id": nativeID }, children);
  return { ...rn, View, InputAccessoryView, Platform: { ...(rn.Platform as object), OS: "ios" } };
});
const { KeyboardBar } = await import("./KeyboardBar.native");

afterEach(cleanup);

describe("(T1426) the iOS keyboard bar in the page", () => {
  it("sits in a holder that takes no touch and no room", () => {
    const { container } = render(<KeyboardBar id="add-save-bar" palette={LIGHT}><span>Save visit</span></KeyboardBar>);
    const bar = container.querySelector("section")!;
    const holder = bar.parentElement!;
    expect(holder.getAttribute("data-pointer-events")).toBe("none");
    expect(JSON.parse(holder.getAttribute("data-style")!)).toEqual({ position: "absolute", width: 0, height: 0, overflow: "hidden" });
  });

  it("still hands iOS the whole bar: the id fields name, and what it carries", () => {
    render(<KeyboardBar id="add-save-bar" palette={LIGHT}><span>Save visit</span></KeyboardBar>);
    const bar = document.querySelector("section")!;
    expect(bar.getAttribute("data-native-id")).toBe("add-save-bar");
    expect(screen.getByTestId("add-save-bar").textContent).toBe("Save visit");
    expect(screen.getByTestId("add-save-bar").getAttribute("data-pointer-events")).toBe("auto");
  });
});
