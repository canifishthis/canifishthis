/**
 * (T2011, r91-twin-1) THE KEEP BOX IN A PHONE'S BROWSER AT 200 % PAGE ZOOM (a window of 160 to 215 px): one column. The picture, the name
 * and its lines, then the band's words; the right band kept its 112 px and "50 cm (20 in) or longer" stood one letter under another.
 */
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LIGHT } from "../theme";
import { KeepBox, ShutGroup, type KeepRowVM } from "./KeepBox";

const windowWidth = (w: number) => {
  Object.defineProperty(document.documentElement, "clientWidth", { value: w, configurable: true });
  Object.defineProperty(window, "innerWidth", { value: w, configurable: true });
  act(() => { window.dispatchEvent(new Event("resize")); });
};
afterEach(() => { cleanup(); windowWidth(390); });

const row = (key: string, name: string, line: string): KeepRowVM => ({ key, name, label: null, sub: null, lines: [line], quiet: [],
  pic: { label: name, testID: `pic:${key}`, onPress: () => {} } });
const ROWS = [row("EB", "Brook trout", "50 cm (20 in) or longer"), row("GB", "Brown trout", "50 cm (20 in) or longer")];
const UPTO = [0, 1].map((i) => ({ from: i, to: i, kind: "upto" as const, text: "counts toward the 1" }));

describe("(T2011) the keep box in a narrow window", () => {
  for (const [w, narrow] of [[160, true], [195, true], [279, true], [280, false], [390, false]] as const) {
    it(`${w} px: ${narrow ? "one column" : "the band at the right"}`, () => {
      windowWidth(w);
      render(<KeepBox head="Keep 1 in all" label={null} strip={null} tag={null} palette={LIGHT} rows={ROWS} bands={UPTO} />);
      const rows = screen.getAllByTestId("keep-row");
      expect(rows.map((r) => getComputedStyle(r).flexDirection)).toEqual(narrow ? ["column", "column"] : ["row", "row"]);
      expect(screen.queryAllByTestId("keep-band").length).toBe(narrow ? 0 : 2);
      expect(rows.map((r) => within(r).queryAllByTestId("keep-band-line").map((e) => e.textContent)))
        .toEqual(narrow ? [["counts toward the 1"], ["counts toward the 1"]] : [[], []]);
      cleanup();
      // the closed group's word stands over its rows, not beside them
      render(<ShutGroup kind="closed" head="Closed" rows={ROWS} palette={LIGHT} />);
      const word = screen.getByTestId("keep-col"), first = screen.getAllByTestId("keep-row")[0]!;
      expect(!!(word.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(narrow);
    });
  }
});
