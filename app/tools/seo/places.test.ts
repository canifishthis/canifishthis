/**
 * (T1723, owner 2026-12-22 "A: In 'Where you can't fish'") A town's docks and beaches on the committed mini release, the whole way:
 * the app's page and the website's words for Sample Lake, open while its village bans fishing from a wharf and at the beaches.
 */
import { describe, expect, it } from "vitest";
import { plain } from "@app/core";
import { openRegsStore } from "@app/data/regs";
import { openMiniRelease } from "@app/data/release/node";
import { appPage, buildDayOf, partModel } from "./model";

describe("a lake's docks and beaches (T1723)", () => {
  it.each([["summer", new Date(2026, 6, 15)], ["winter", new Date(2026, 11, 22)]])(
    "%s: the lake is open, the app links the town by name, the website says the name", async (_season, on) => {
      const page = await appPage(await openRegsStore(openMiniRelease()), null, "wbk:800000002", 0, buildDayOf(on));
      expect(page.status).not.toBe("closed");
      expect(page.keep.whereNot!.items.map((i) => plain(i.text)).slice(0, 2)).toEqual([
        "No fishing: from Sample Wharf Village of Mini East ↗",
        "No fishing: at swimming beaches, May 1 to October 1 Village of Mini East ↗"]);
      expect(partModel(page).sections.find((s) => s.title === "Where you can’t fish")!.items.map((i) => i.text).slice(0, 2)).toEqual([
        "No fishing: from Sample Wharf (Village of Mini East)",
        "No fishing: at swimming beaches, May 1 to October 1 (Village of Mini East)"]);
    }, 30_000);
});
