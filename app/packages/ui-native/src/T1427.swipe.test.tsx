/**
 * (T1427, staging report 2026-12-05: "swiping left or right does not switch between the water's tabs") THE TAB SWIPE ON A
 * PHONE. Two things this ticket changed, each pinned here:
 *
 *  1. A detector with nothing shielded under it (the Rules body, the headers) activates on the recogniser's own offsets,
 *     natively; one with a shielded thing under it (a map, the chart, a sideways row) activates by hand (T300). The
 *     detector counts its mounted shields and hands the answer to `activateByHand`, whose phone half is read directly.
 *  2. The forecast days under the Conditions panel's horizon strip scroll sideways: a drag that starts on that row is the
 *     row's, never a change of tab; a drag on the strip above it still moves the tab.
 *
 * What it does NOT prove: how either feels under a finger, against a real ScrollView. That is the phones' (the ticket's
 * `## Built` says what to check).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { horizonChips } from "@app/ui";

const asked: boolean[] = [];
vi.mock("./swipeActivation", () => ({
  activateByHand: (_held: () => boolean, shielded: boolean) => { asked.push(shielded); return {}; },
}));
const { SwipeShield, ViewSwipe } = await import("./ViewSwipe");
const { HorizonPicker } = await import("./HorizonPicker");
const { activateByHand: phoneActivation } = await import("./swipeActivation.native");
const { LIGHT } = await import("./theme");

afterEach(() => { cleanup(); asked.length = 0; });
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  window.dispatchEvent(new Event("resize"));
});

const swipe = (release = vi.fn(() => null)) => ({ enabled: true, starts: () => true, offset: (dx: number) => dx, release });

describe("the phone's activation follows what is under the detector", () => {
  it("no shield under it: native offsets; a shield mounted: by hand; the shield gone: native again", () => {
    const page = (withMap: boolean) => (
      <GestureHandlerRootView>
        <ViewSwipe swipe={swipe()}>
          <Text>Rules</Text>
          {withMap ? <SwipeShield><Text>a map</Text></SwipeShield> : null}
        </ViewSwipe>
      </GestureHandlerRootView>);
    const { rerender } = render(page(false));
    const plain = asked.at(-1);
    rerender(page(true));
    const shielded = asked.at(-1);
    rerender(page(false));
    expect([plain, shielded, asked.at(-1)]).toEqual([false, true, false]);
  });

  it("the phone half: unshielded adds nothing (the recogniser's own offsets); shielded activates by hand", () => {
    const held = () => false;
    expect([phoneActivation(held, false), phoneActivation(held, true).manualActivation]).toEqual([{}, true]);
  });
});

describe("the forecast days row on a swiping body", () => {
  const drag = (pressOn: () => Element) => {
    const release = vi.fn(() => null);
    render(
      <GestureHandlerRootView>
        <ViewSwipe swipe={swipe(release)}>
          <HorizonPicker palette={LIGHT} testID="panel-horizons" chips={horizonChips(0)} onPick={() => {}} />
        </ViewSwipe>
      </GestureHandlerRootView>);
    fireEvent.click(screen.getByLabelText("Choose a forecast day"));
    const t = { identifier: 1, force: 1, clientX: 200, clientY: 100, pageX: 200, pageY: 100, target: null };
    act(() => { fireEvent.touchStart(pressOn(), { touches: [t], changedTouches: [t] }); });
    act(() => {
      fireGestureHandler(getByGestureTestId("view-swipe"), [
        { absoluteX: 200, translationX: 0, translationY: 0 },
        { absoluteX: 80, translationX: -120, translationY: 0, velocityX: 0 }]);
    });
    cleanup();
    return release.mock.calls.length;
  };

  it("a drag that starts on the days row is the row's; one on the strip above moves the tab", () => {
    const day = () => screen.getByTestId("panel-horizons-list").firstElementChild!;
    const strip = () => screen.getByLabelText("Choose a forecast day");
    expect([drag(day), drag(strip)]).toEqual([0, 1]);
  });
});
