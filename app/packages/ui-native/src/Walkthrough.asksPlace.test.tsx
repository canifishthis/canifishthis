/** (T2107, the owner's card ui-g-map 3) The tour's last card on a phone says that the phone's location question comes next; only the last, and only while it is to come. */
import { afterAll, afterEach, expect, it } from "vitest";
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import { Platform } from "react-native";
import { useCoachRegistry } from "./CoachMarks";
import { LIGHT } from "./theme";

const web = Platform.select;
Platform.select = ((o: { default?: unknown }) => o.default) as never;   // a phone's: the card's own switch is read as its file loads
const { GUIDE_STEPS, GuideCard } = await import("./Walkthrough");
afterAll(() => { Platform.select = web; });
afterEach(cleanup);

const LINE = "Next, your phone asks for your location, to show the waters near you.";

it("the last card alone, and nothing once the question was answered", () => {
  const registry = renderHook(() => useCoachRegistry()).result.current;
  const body = (at: number, asksPlace: boolean) => {
    const guide = { open: true, pending: false, at, next() {}, back() {}, finish() {}, reopen() {} };
    render(<GuideCard guide={guide} palette={LIGHT} registry={registry} top={60} bottom={64} asksPlace={asksPlace} />);
    const said = document.body.textContent!.includes(LINE);
    cleanup();
    return said;
  };
  const last = GUIDE_STEPS.length - 1;
  expect([body(0, true), body(last, true), body(last, false)]).toEqual([false, true, false]);
  expect(screen.queryByTestId("guide")).toBeNull();
});
