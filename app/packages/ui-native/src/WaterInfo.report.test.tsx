/**
 * (T1364) The Info tab has "Report a problem with this water", the same link and the same menu function as the Conditions and
 * Map views; the report it opens names the Info tab.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { whereLines } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, SectionId } from "@app/data";
import { WaterInfo } from "./WaterViews";
import type { MenuControls } from "@app/ui";
import { MenuContext } from "./menu/MenuContext";
import { LIGHT } from "./theme";

afterEach(cleanup);

describe("(T1364) report a problem on the Info tab", () => {
  it("is drawn, and opens the report form with the water and the Facts tab named", async () => {
    const report = vi.fn();
    const runs = { facts: {} as never, problem: null, loading: false, chosen: [], pentad: 58 } as never;
    render(<MenuContext.Provider value={{ report } as unknown as MenuControls}>
             <WaterInfo source={makeFixtureSource()} item={"gnis:8634" as ItemId} tapSid={15 as SectionId} palette={LIGHT} runs={runs} offered />
           </MenuContext.Provider>);
    const link = await screen.findByTestId("report-link-water-info");
    expect(link.textContent).toBe("Report a problem with this water");
    fireEvent.click(link);
    expect(report).toHaveBeenCalledTimes(1);
    const where = report.mock.calls[0]![0];
    expect(where).toMatchObject({ screen: "water · info", tab: "Facts", water: "gnis:8634", section: null });
    expect(whereLines(where)).toEqual(expect.arrayContaining(["Screen: water · info", "Tab: Facts"]));
  });

  it("draws nothing without the Shell's menu (a screen mounted alone)", async () => {
    const runs = { facts: {} as never, problem: null, loading: false, chosen: [], pentad: 58 } as never;
    render(<WaterInfo source={makeFixtureSource()} item={"gnis:8634" as ItemId} tapSid={15 as SectionId} palette={LIGHT} runs={runs} offered />);
    await screen.findByTestId("water-info");
    expect(screen.queryByTestId("report-link-water-info")).toBeNull();
  });
});
