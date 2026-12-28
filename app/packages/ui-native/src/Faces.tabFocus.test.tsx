/** (T1703) A view's tab pressed with the keyboard: the new view's strip is another element, and its tab takes the focus the old one held. */
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { WaterView } from "@app/core";
import { ViewTabs } from "./Faces";
import { LIGHT } from "./theme";

afterEach(cleanup);

function Page({ to }: { to?: (v: WaterView) => void }) {
  const [on, setOn] = useState<WaterView>("regs");
  return <><input data-testid="field" />
    <ViewTabs key={on} palette={LIGHT} views={["regs", "conditions", "map"]} on={on} onView={(v) => { to?.(v); setOn(v); }} /></>;
}
const focused = () => document.activeElement?.getAttribute("data-testid") ?? null;

it("the pressed tab holds the focus in the new view; focus held elsewhere is never taken, nor by a view that opened by itself", () => {
  const page = render(<Page />);
  expect(focused()).toBeNull();
  screen.getByTestId("water-view-conditions").focus();
  fireEvent.click(screen.getByTestId("water-view-conditions"));
  expect(focused()).toBe("water-view-conditions");
  page.unmount();
  render(<Page to={() => screen.getByTestId("field").focus()} />);
  fireEvent.click(screen.getByTestId("water-view-map"));
  expect(focused()).toBe("field");
});
