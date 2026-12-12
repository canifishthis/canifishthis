/**
 * (owner 2026-12-11: "Very low" on two lines in the Conditions Flow key on the phone) A KEY ROW'S WORDS BREAK WHERE THEY WERE MEASURED:
 * Android drew "Very low" wider than Yoga measured it, so it wrapped (and lost its second word at text 1.3) in a card with room
 * for it. A `LegendRow`'s words grow into the row's free room and shrink at the card's edge, never from a zero basis (T1533). The
 * app's `Text` is stood in for by one that writes its flex style onto the page.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createElement as h, Fragment } from "react";
import { LegendRow, Swatch } from "./Legend";
import { LIGHT } from "./theme";

vi.mock("./Text", () => ({
  Text: ({ style, children }: { style?: { flexGrow?: number; flexShrink?: number; flex?: number }; children?: unknown }) =>
    h("span", { "data-grow": String(style?.flexGrow), "data-shrink": String(style?.flexShrink), "data-flex": String(style?.flex) }, children as never),
  Selectable: ({ children }: { children?: unknown }) => h(Fragment, null, children as never),
}));

afterEach(() => { cleanup(); });

describe("a key row's words", () => {
  it("grow into the row's room and shrink to wrap at the card's edge (never a zero basis, T1533)", () => {
    const { container } = render(h(LegendRow, { palette: LIGHT, swatch: h(Swatch, { kind: "area", colour: LIGHT.ink }), children: "Very low" }));
    const words = container.querySelector("span[data-grow]")!;
    expect([words.textContent, words.getAttribute("data-grow"), words.getAttribute("data-shrink"), words.getAttribute("data-flex")])
      .toEqual(["Very low", "1", "1", "undefined"]);
  });
});
