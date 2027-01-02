/**
 * (T2125, the owner's yes to look-speak-words) WHAT A SCREEN READER IS TOLD: the year bar's closed dates and not twelve letters; one chosen star
 * or drop of five, not all that are lit; on a phone, which has no "pressed", the shared button says "selected".
 */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Platform } from "react-native";
import type { StripVM } from "@app/core";
import { LIGHT } from "./theme";
import { Pressable } from "./Pressable";
import { Drops, Stars } from "./add/Marks";
import { CalendarAxis, YearStrip } from "./regs/YearStrip";
import { TroutYearBar } from "./regs/TroutYearBar";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("the year bars say their closed dates, and the month letters are not read", () => {
  const strip: StripVM = { status: "open", line: [{ kind: "status", text: "Open today" }, { kind: "later", text: "Closed Jun 1–30" }],   // (T2144) the line under the bar is not said twice
    runs: [{ bits: 0, days: 151 }, { bits: 1, days: 30 }, { bits: 4, days: 184 }],
    todayAt: 0.9, months: ["J", "F"], legend: [] };
  render(<><YearStrip strip={strip} palette={LIGHT} /><CalendarAxis months={strip.months} game={strip.legend} salmon={null} palette={LIGHT} />
    <TroutYearBar year={{ title: "Trout and char through the year", runs: [["release", 151], ["closed", 214]] }} palette={LIGHT} /></>);
  expect([screen.getByTestId("strip-bar"), screen.getByTestId("trout-year-bar")].map((e) => e.getAttribute("aria-label")))
    .toEqual(["Open today. Closed Jun 1–30.", "Trout and char through the year. Closed Jun 1–Dec 31."]);
  expect(screen.getByTestId("strip-months").getAttribute("aria-hidden")).toBe("true");
});

it("three stars and three drops chosen: one of five is the answer each time", () => {
  render(<><Stars palette={LIGHT} value={3} onChange={() => {}} /><Drops palette={LIGHT} value={3} onChange={() => {}} /></>);
  const on = (name: string, how: string) => [1, 2, 3, 4, 5].filter((n) => screen.getByTestId(`add-${name}-${n}`).getAttribute(how) === "true");
  expect([on("star", "aria-pressed"), on("drop", "aria-checked")]).toEqual([[3], [3]]);
});

it("the shared button: \"selected\" on a phone, \"pressed\" alone on the web", () => {
  const seen = (["ios", "web"] as const).map((os) => {
    vi.spyOn(Platform, "select").mockImplementation(((o: Record<string, unknown>) => (os in o ? o[os] : o.default)) as never);
    render(<Pressable testID="b" aria-pressed>x</Pressable>);
    const got = screen.getByTestId("b").getAttribute("aria-selected");
    cleanup();
    return got;
  });
  expect(seen).toEqual(["true", null]);
});
