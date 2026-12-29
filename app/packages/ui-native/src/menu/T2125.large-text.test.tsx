/**
 * (T2125, owner 2026-12-29: "Yes, do it") THE LARGEST TEXT IN MORE: the email address and a data row's date stand under their names, at the left,
 * with the whole width; the A to Z strip drops letters before they run into each other. A browser lays widths out: here, what each part asks for.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { PixelRatio } from "react-native";
import type { DataInput } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "../theme";
import { GlossaryPage } from "./GlossaryPage";
import { MoreScreen } from "./MoreScreen";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const scale = (n: number) => vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(n);
const DATA: DataInput = { sources: null, validUntil: null, tiles: null, tilesPaired: true, feedFetchedAt: null, now: Date.now(), newRelease: null, forecastIssuedAt: null };

it("More: the address and the dates under their names with large text, beside them without", () => {
  const seen = [1, 2].map((n) => {
    scale(n);
    const r = render(<LayoutWidthContext.Provider value={360}><MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact="hello@example.org"
      theme="light" onTheme={() => {}} onPick={() => {}} /></LayoutWidthContext.Provider>);
    const value = screen.getByTestId("contact-value"), date = r.container.querySelector<HTMLElement>('[data-testid^="data-shown-"]')!;
    const got = [getComputedStyle(value.parentElement!).flexDirection, getComputedStyle(value).flexShrink, getComputedStyle(date).textAlign, getComputedStyle(date).width];
    r.unmount();
    return got;
  });
  expect(seen).toEqual([["row", "1", "right", "auto"], ["column", "1", "start", "100%"]]);
});

it("the A to Z strip: a letter 1.25 times as large takes that much more room, so a small phone shows every second one", () => {
  const letters = (n: number) => {
    scale(n);
    const r = render(<GlossaryPage glossary={{ state: "ready", value: { terms: [{ id: "a", term: "Adipose fin", says: "x", pages: [] }] } } as never} term={null}
                                   onTerm={() => {}} onCloseTerm={() => {}} palette={LIGHT} />);
    act(() => (screen.getByTestId("glossary-rail") as unknown as { __reactLayoutHandler: (e: object) => void })
      .__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 28, height: 416 } } }));
    const got = r.container.querySelectorAll('[data-testid^="glossary-rail-"]').length;
    r.unmount();
    return got;
  };
  expect([letters(1), letters(2)]).toEqual([26, 13]);
});
