/**
 * (T1514, owner 2026-12-11: "(A) normally except for narrow phone where calendar is smooshed then it becomes 2 line design
 * again (C)") the calendar block's head: the longest name with a tag, no date in the block, the mark in its own space, the
 * answer beside the bar in one column (A) or above a full-width bar where the bar would be squeezed (C), and no key on a
 * calendar of one kind of day.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { StripVM } from "@app/core";
import { AnswerColumn, CalendarAxis, StripWidthHint, YearStrip, answerBeside, type AnswerCol } from "./YearStrip";
import { LIGHT } from "../theme";
import { GUTTER } from "../theme";

afterEach(cleanup);

const CLOSED: StripVM = {
  status: "closed", todayAt: 0.95, months: ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"],
  line: [{ kind: "status", text: "Closed" }, { kind: "when", text: "today" }],
  runs: [{ bits: 1, days: 365 }],
  legend: [{ bit: 1, mark: "✕", label: "Closed" }],
};
const MIXED: StripVM = { ...CLOSED, status: "open", line: [{ kind: "status", text: "Open" }],
  runs: [{ bits: 0, days: 200 }, { bits: 1, days: 165 }], legend: [{ bit: 0, mark: "✓", label: "Open" }, { bit: 1, mark: "✕", label: "Closed" }] };
const col = (beside: boolean): AnswerCol => ({ beside, col: 124, report: () => {} });

const block = (strip: StripVM, ctx: AnswerCol) => (
  <StripWidthHint.Provider value={300}>
    <AnswerColumn.Provider value={ctx}>
      <YearStrip strip={strip} palette={LIGHT} title="Salmon and game fish" tag="B.C. Synopsis" one="Salmon and game fish: closed" />
      <CalendarAxis months={strip.months} game={strip.legend} salmon={null} palette={LIGHT} />
    </AnswerColumn.Provider>
  </StripWidthHint.Provider>
);

describe("(T1944) No ice fishing, under the game fish's answer", () => {
  for (const beside of [true, false]) {
    it(beside ? "beside the bar: in the answer's column, and the bar stays level with its answer" : "above the bar: between the answer and the bar", () => {
      render(block({ ...MIXED, ice: "No ice fishing" }, col(beside)));
      const words = screen.getByTestId("keep-ice"), answer = screen.getByTestId("st:open"), bar = screen.getByTestId("strip-bar");
      // a screen reader hears the words once: never the mark, nor the twin that measures them
      expect([...words.children].map((e) => [e.textContent, e.getAttribute("aria-hidden")]))
        .toEqual([["✕", "true"], ["No ice fishing", null], ["No ice fishing", "true"]]);
      // (owner 2026-12-24: "But bigger") as big as the block's name
      expect((words.children[1] as HTMLElement).style.fontSize).toBe(screen.getByTestId("keep-strip-title").style.fontSize);
      expect(!!(answer.compareDocumentPosition(words) & Node.DOCUMENT_POSITION_FOLLOWING)
        && !!(words.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
      expect(words.parentElement!.style.position === "absolute").toBe(beside);
    });
  }
  it("a strip without it draws no line", () => {
    render(block(MIXED, col(true)));
    expect(screen.queryByTestId("keep-ice")).toBeNull();
  });
});

describe("(T1514) the season block's head", () => {
  it("A: the name and its tag, then the answer beside the bar in the column; no date, no 'today' line; the months under the bar", () => {
    render(block(CLOSED, col(true)));
    expect([screen.getByTestId("keep-strip-title").textContent, screen.getByTestId("keep-strip-title:tag").textContent])
      .toEqual(["Salmon and game fish", "B.C. Synopsis"]);
    const row = screen.getByTestId("answer-row");
    expect(row.contains(screen.getByTestId("strip-bar"))).toBe(true);
    expect([screen.getByTestId("st:closed:mark").textContent, screen.getByTestId("st:closed").textContent]).toEqual(["✕", "✕Closed"]);
    expect(screen.getByTestId("st:closed:mark").getAttribute("aria-hidden")).toBe("true");   // drawn, not said: the word says it
    expect(screen.queryByTestId("calendar-date")).toBeNull();
    expect(screen.getByTestId("keep-strip").textContent).not.toMatch(/today/);
    expect(screen.getByTestId("calendar-axis").style.paddingLeft).toBe(`${GUTTER + 124 + 12}px`);
  });
  it("C: squeezed, the answer above and the bar its full width", () => {
    render(block(CLOSED, col(false)));
    expect(screen.queryByTestId("answer-row")).toBeNull();
    expect(screen.getByTestId("answer-stack").contains(screen.getByTestId("strip-bar"))).toBe(true);
    expect(screen.getByTestId("calendar-axis").style.paddingLeft).toBe(`${GUTTER}px`);
  });
  it("no key on a calendar of one kind; a key on one of two", () => {
    render(block(CLOSED, col(true)));
    expect(screen.queryAllByTestId("strip-legend-item")).toHaveLength(0);
    cleanup();
    render(block(MIXED, col(true)));
    expect(screen.getAllByTestId("strip-legend-item").map((e) => e.textContent)).toEqual(["✓ Open", "✕ Closed"]);
  });
  it("beside while the bar keeps 16 px a month: a 390 phone at 1×; a 360 phone at 1.3× falls back", () => {
    const inner = (w: number) => w - 2 * GUTTER;
    expect(answerBeside(inner(390), 124, 1)).toBe(true);
    expect(answerBeside(inner(1280), 124, 1)).toBe(true);
    expect(answerBeside(inner(360), Math.ceil(124 * 1.3), 1.3)).toBe(false);
    expect(answerBeside(inner(390), Math.ceil(124 * 1.3), 1.3)).toBe(false);
    expect(answerBeside(0, 124, 1)).toBe(false);
  });
});
