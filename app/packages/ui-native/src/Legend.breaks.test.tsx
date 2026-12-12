/**
 * (owner 2026-12-11: "Very low" on two lines in the Conditions Flow key on the phone) A KEY ROW'S WORDS BREAK WHERE THEY WERE MEASURED:
 * Android's default high-quality breaker wrapped "Very low" (and cut its second word at text 1.3) in a card with room for it, so a
 * `LegendRow`'s words ask for the simple breaker. react-native-web drops `textBreakStrategy`, so the app's `Text` is stood in for by
 * one that writes what it was given onto the page.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createElement as h, Fragment } from "react";
import { LegendRow, Swatch } from "./Legend";
import { LIGHT } from "./theme";

vi.mock("./Text", () => ({
  Text: ({ textBreakStrategy, style, children }: { textBreakStrategy?: string; style?: { flexShrink?: number; flex?: number }; children?: unknown }) =>
    h("span", { "data-break": String(textBreakStrategy), "data-shrink": String(style?.flexShrink), "data-flex": String(style?.flex) }, children as never),
  Selectable: ({ children }: { children?: unknown }) => h(Fragment, null, children as never),
}));

afterEach(() => { cleanup(); });

describe("a key row's words", () => {
  it("use Android's simple breaker, and still shrink to wrap at the card's edge (never a zero basis, T1533)", () => {
    const { container } = render(h(LegendRow, { palette: LIGHT, swatch: h(Swatch, { kind: "area", colour: LIGHT.ink }), children: "Very low" }));
    const words = container.querySelector("span[data-break]")!;
    expect([words.textContent, words.getAttribute("data-break"), words.getAttribute("data-shrink"), words.getAttribute("data-flex")])
      .toEqual(["Very low", "simple", "1", "undefined"]);
  });
});
