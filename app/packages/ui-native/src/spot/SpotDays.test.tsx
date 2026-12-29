/** (T1925) The day's pane says what its score rests on only when the day has a score. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { LikeDayVM, LikeVisitView } from "@app/ui";
import { SpotDays } from "./SpotDays";
import { actionsStack } from "./SpotPage";
import { LIGHT } from "../theme";

afterEach(cleanup);
const day = (score: string, spotDay: LikeDayVM["spotDay"]) =>
  ({ date: "2030-07-01", top: "Mon", sub: "1 Jul", score, read: null, best: false, spotDay }) as unknown as LikeDayVM;
const show = (d: LikeDayVM) => render(<SpotDays like={{ days: [d] } as unknown as LikeVisitView} picked={0} onPick={() => {}} palette={LIGHT} />);

describe("<SpotDays>", () => {
  it("a day with a score: Based on, the visits and the closest one", () => {
    show(day("4.2", { rests: 2, far: false, note: null, factors: [], closest: { stars: "4★", date: "Sun 6 Dec", pct: 80 } }));
    expect(screen.getByTestId("spot-day-based-on").textContent).toBe("Based on2 rated visitsClosest visit: 4★ on Sun 6 Dec80% similar");
  });
  it("no score (the forecast did not come): no count of visits", () => {
    show(day("-", { rests: 0, far: true, note: null, factors: [], closest: null }));
    expect([screen.getByTestId("spot-day-pane").textContent!.includes("rated visit"), screen.queryByTestId("spot-day-based-on")]).toEqual([false, null]);
  });
  it("(T1989) what the score leaves out is said at the top, before what it rests on", () => {
    const NOTE = "No flow forecast for this day. The score uses weather only, so it gives 4 stars at most.";
    show(day("4.0★", { rests: 1, far: false, note: NOTE, factors: ["Cloud: More cloud than on your visit"], closest: { stars: "5★", date: "Sun 6 Dec", pct: 97 } }));
    expect(screen.getByTestId("spot-day-pane").textContent).toBe(
      `Mon, 1 Jul4.0★${NOTE}Based on1 rated visitClosest visit: 5★ on Sun 6 Dec97% similarCompared with your 5★ visit on Sun 6 DecCloudMore cloud than on your visit`);
  });
});

describe("(T2032) which day is open before a tap", () => {
  const D = (n: number, read: string | null, best: boolean) =>
    ({ date: `2030-07-0${n}`, top: "Mon", sub: `${n} Jul`, score: read ? "3.4★" : "—", read, best, spotDay: { rests: 0, far: false, note: null, factors: [], closest: null } });
  const open = (...days: ReturnType<typeof D>[]) => {
    render(<SpotDays like={{ days } as unknown as LikeVisitView} picked={null} onPick={() => {}} palette={LIGHT} />);
    const at = days.map((_, i) => screen.getByTestId(`spot-day-tile-${i}`).getAttribute("aria-pressed"));
    const best = screen.queryAllByText("Best").length;
    cleanup();
    return [at.indexOf("true"), best];
  };
  it("the best day; with no best day the first one with a score, and the word Best nowhere", () => {
    expect([open(D(1, "OK", false), D(2, "Good", true)), open(D(1, null, false), D(2, "OK", false), D(3, "OK", false)), open(D(1, null, false))])
      .toEqual([[1, 1], [1, 0], [0, 0]]);
  });
  it("(T2035) a closed day says Closed under its tile and beside its stars; an open day is opened before it", () => {
    const shut = { ...D(1, "Closed", false), closed: true as const };
    expect([open(shut, D(2, "OK", false)), open(shut, D(2, null, false))]).toEqual([[1, 0], [0, 0]]);
    // MUTATION (T2125): the first day with any word -> with no forecast, a river open today shows Friday, Closed
    expect(open(D(1, null, false), { ...shut, date: "2030-07-02" })).toEqual([0, 0]);
    render(<SpotDays like={{ days: [shut, D(2, "OK", false)] } as unknown as LikeVisitView} picked={0} onPick={() => {}} palette={LIGHT} />);
    expect([0, 1].map((i) => screen.getByTestId(`spot-day-tile-${i}`).textContent)).toEqual(["Mon3.4★Closed", "Tue3.4★\u00a0"]);
    expect(screen.getByTestId("spot-day-tile-0").getAttribute("aria-label")).toBe("Mon, 1 Jul, Closed, 3.4★");
    expect(screen.getByTestId("spot-day-pane").textContent).toBe("Mon, 1 Jul3.4★Closed");
  });
});

describe("(T1989) the buttons under a spot's name", () => {
  it("side by side at the sizes most people use; one under the other when the largest text needs it; before a layout, side by side", () => {
    // the room of a phone 320, 360, 390 and 736 wide
    const at = (room: number) => [1, 1.15, 1.3, 2, 3.1].map((scale) => actionsStack(room, scale, ["Map", "Parking", "Share"]));
    expect([at(284), at(324), at(354), at(700)]).toEqual([
      [false, true, true, true, true], [false, false, true, true, true], [false, false, false, true, true], [false, false, false, false, false]]);
    expect(actionsStack(0, 2, ["Map"])).toBe(false);
  });
  it("(T2098) four stand two by two, so they fit a 320 px phone up to 1.3 of the usual size", () => {
    const at = (room: number) => [1, 1.15, 1.3, 2, 3.1].map((scale) => actionsStack(room, scale, ["Rules", "Map", "Parking", "Share"]));
    expect([at(284), at(354)]).toEqual([[false, false, false, true, true], [false, false, false, false, false]]);
  });
});
