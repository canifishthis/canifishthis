/**
 * (T1975, r80-twin-5) IN A PHONE'S BROWSER AT 200 % PAGE ZOOM (a window of 160 to 215 px) the Gear tab's values and the fish of the
 * runs table go under their label or picture, so "barbless" and "Steelhead" stay whole. From 280 px on they stand beside it.
 */
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { runsTable, type GearLineVM } from "@app/core";
import { LIGHT } from "./theme";
import { GearLines } from "./regs/GearLines";
import { RunsTableView } from "./info/RunsTable";
import { fraserHope } from "./info/fixtures";

const windowWidth = (w: number) => {
  Object.defineProperty(document.documentElement, "clientWidth", { value: w, configurable: true });
  Object.defineProperty(window, "innerWidth", { value: w, configurable: true });
  act(() => { window.dispatchEvent(new Event("resize")); });
};
afterEach(() => { cleanup(); windowWidth(390); });

const HOOK = { k: "hook", label: "Hooks", values: ["Single barbless hook"], valueTerms: [[]], terms: [], changes: [], src: null } as unknown as GearLineVM;
const flow = (id: string) => screen.getAllByTestId(id).map((e) => getComputedStyle(e).flexDirection);

describe("(T1975) words whole in a narrow window", () => {
  for (const [w, way] of [[160, "column"], [195, "column"], [279, "column"], [280, "row"], [390, "row"]] as const) {
    it(`${w} px: ${way}`, () => {
      windowWidth(w);
      render(<GearLines mode={null} lines={[HOOK]} palette={LIGHT} actions={{ onSheet: () => {}, onBook: () => {} }} />);
      render(<RunsTableView table={runsTable(fraserHope())!} palette={LIGHT} />);
      expect(flow("gear-line-row")).toEqual([way]);
      expect(new Set(flow("runs-name"))).toEqual(new Set([way]));
      expect(screen.getByTestId("gear-line-row").textContent).toBe("HooksSingle barbless hook");
    });
  }
});
