/** (T1925) The day's pane says what its score rests on only when the day has a score. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { LikeDayVM, LikeVisitView } from "@app/ui";
import { SpotDays } from "./SpotDays";
import { LIGHT } from "../theme";

afterEach(cleanup);
const day = (score: string, spotDay: LikeDayVM["spotDay"]) =>
  ({ date: "2030-07-01", top: "Mon", sub: "1 Jul", score, read: null, best: false, spotDay }) as unknown as LikeDayVM;
const show = (d: LikeDayVM) => render(<SpotDays like={{ days: [d] } as unknown as LikeVisitView} picked={0} onPick={() => {}} palette={LIGHT} />);

describe("<SpotDays>", () => {
  it("a day with a score: Based on, the visits and the closest one", () => {
    show(day("4.2", { rests: 2, far: false, factors: [], closest: { stars: "4★", date: "Sun 6 Dec", pct: 80 } }));
    expect(screen.getByTestId("spot-day-based-on").textContent).toBe("Based on2 rated visitsClosest visit: 4★ on Sun 6 Dec80% similar");
  });
  it("no score (the forecast did not come): no count of visits", () => {
    show(day("-", { rests: 0, far: true, factors: [], closest: null }));
    expect([screen.getByTestId("spot-day-pane").textContent!.includes("rated visit"), screen.queryByTestId("spot-day-based-on")]).toEqual([false, null]);
  });
});
