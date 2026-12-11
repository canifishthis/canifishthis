/** (T1480) The Layers ground cards: the tag sits after the card's words, wraps whole words inside its card, and a card that
 *  cannot hold its tag's longest word is not squeezed below it (the row wraps instead). */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Badge, fitBadgeWidth } from "./Badge";
import { OptionRow, type Option } from "./OptionRow";
import { LIGHT } from "./theme";

afterEach(cleanup);
const OPTS: Option[] = [
  { k: "map", t: "Map", note: "Works offline" },
  { k: "sat", t: "Satellite", note: "Photo map · needs internet", tag: "Needs a connection", disabled: true },
  { k: "cor", t: "Corridors", note: "Close-up photos of rivers. Download them to use offline.", tag: "None saved", opens: true },
];
const rows = () => render(<OptionRow palette={LIGHT} options={OPTS} value="map" onChange={() => {}} shape="square" label="Map" />);

describe("(T1480) ground card tags", () => {
  it("the tag comes after the note in the card's flow, never at a fixed place", () => {
    rows();
    for (const [k, tag] of [["sat", "Needs a connection"], ["cor", "None saved"]] as [string, string][]) {
      const card = screen.getByTestId(`option-${k}`);
      const note = screen.getByText(OPTS.find((o) => o.k === k)!.note!);
      const word = screen.getByText(tag);
      expect(note.compareDocumentPosition(word) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(card.contains(word)).toBe(true);
      // the badge may shrink and wrap inside its card (the default badge is `flexShrink: 0`)
      expect(getComputedStyle(word.parentElement!).flexShrink).toBe("1");
    }
  });
  it("the cards wrap, and a card's minimum is its tag's longest word (CONNECTION), not the whole tag", () => {
    rows();
    expect(getComputedStyle(screen.getByRole("radiogroup")).flexWrap).toBe("wrap");
    const min = (k: string) => parseFloat(getComputedStyle(screen.getByTestId(`option-${k}`)).minWidth);
    expect(min("sat")).toBeGreaterThanOrEqual(fitBadgeWidth("CONNECTION", 1));
    expect(min("sat")).toBeLessThan(fitBadgeWidth("NEEDSACONNECTION", 1));
    // a card without a tag still holds its longest word whole (the largest text size squeezed "Works offline" to "Work/s offli/ne")
    expect(min("map")).toBeGreaterThan(0);
  });
  it("a fitting badge may shrink and wrap; the default badge never does", () => {
    render(<><Badge palette={LIGHT} label="Needs a connection" testID="f" fit /><Badge palette={LIGHT} label="Estimate" testID="n" /></>);
    expect(getComputedStyle(screen.getByTestId("f")).flexShrink).toBe("1");
    expect(getComputedStyle(screen.getByTestId("n")).flexShrink).toBe("0");
  });
});
