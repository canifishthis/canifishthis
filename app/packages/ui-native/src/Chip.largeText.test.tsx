/**
 * (T1418, owner 2026-12-06 "Let them grow") REPORT A PROBLEM's kind chips follow the text size to the app's 2x cap (the Sheet
 * `Choice` pills, the one row of chips that wraps onto new rows); every other chip keeps its label at `LABEL_SCALE` (1.3), and
 * the default size is as before. react-native-web drops `maxFontSizeMultiplier`, so the app's `Text` is stood in for by one
 * that writes the cap it was given onto the page.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createElement as h, Fragment } from "react";
import { MENU_WORDS, REPORT_REASONS } from "@app/core";
import { Chip } from "./Chip";
import { Choice } from "./Sheet";
import { LIGHT } from "./theme";

vi.mock("./Text", () => ({
  Text: ({ maxFontSizeMultiplier, children }: { maxFontSizeMultiplier?: number; children?: unknown }) =>
    h("span", { "data-cap": String(maxFontSizeMultiplier) }, children as never),
  Selectable: ({ children }: { children?: unknown }) => h(Fragment, null, children as never),
}));

afterEach(() => { cleanup(); });

/** each chip's words and the cap its Text was given, in order */
const caps = () => Array.from(document.querySelectorAll("span[data-cap]")).map((s) => [s.textContent, s.getAttribute("data-cap")]);

describe("(T1418) Report a problem's kind chips at a large text size", () => {
  it("every kind chip grows to the 2x cap", () => {
    const w = MENU_WORDS.report;
    render(<Choice palette={LIGHT} options={REPORT_REASONS.map((k) => ({ k, t: w.reasons[k] }))} value="rule"
                   onChange={() => {}} label={w.reason} flush />);
    expect(caps()).toEqual(REPORT_REASONS.map((k) => [w.reasons[k], "2"]));
    expect(screen.getByRole("radiogroup").getAttribute("aria-label")).toBe(w.reason);
  });

  it("any other chip keeps its label at 1.3x (MUTATION PIN: grow is the Choice pills' alone)", () => {
    render(<>
      <Chip palette={LIGHT} look="choice" label="Adult" on onPress={() => {}} />
      <Chip palette={LIGHT} look="day" label="Today" on={false} onPress={() => {}} role="button" />
      <Chip palette={LIGHT} look="toggle" label="GFS" on onPress={() => {}} role="checkbox" />
      <Chip palette={LIGHT} look="choice" label="Wrong rule" on onPress={() => {}} grow />
    </>);
    expect(caps()).toEqual([["Adult", "1.3"], ["Today", "1.3"], ["GFS", "1.3"], ["Wrong rule", "2"]]);
  });
});
