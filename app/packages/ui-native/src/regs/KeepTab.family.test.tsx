/**
 * (T1189, owner 2026-11-27 23:35 "S1, slimmer") THE CARD'S FAMILY LINES: with a DFO salmon bar and a game-fish bar both on the
 * page, the Rules tab opens with two short lines (the map's family first), that family's block, and the other family's
 * block behind a real fold. A page the map's family does not reach (no `family`, no salmon bar) is drawn as it was.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SALMON_WORDS, type KeepVM, type RegsPage } from "@app/core";
import { hitArea } from "./hit";
import { KeepTab } from "./KeepTab";
import { LIGHT } from "../theme";
import type { KeepActions } from "./LineText";
import vedder1010 from "./fixtures/vedder_1010.json";
import { TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(cleanup);

const keep = (vedder1010 as unknown as RegsPage).keep as KeepVM;
const STRIP = { title: "Salmon (DFO)", by: "dfo", status: "open", mark: "✓ ", word: "Open", when: "today", soon: null,
  generalTitle: "Game fish (B.C. rules)", legend: [{ drawn: "open", label: "open" }], runs: [{ drawn: "open", days: 365 }] } as const;
const actions: KeepActions = { onSheet() {}, onDay() {}, onTab() {}, onBook() {} };
const salmon = { row: { source: "dfo", thumb: "CO", name: SALMON_WORDS.title, value: "open", tone: "keep" }, card: () => <span>salmon card</span> } as const;

const mount = (over: { family?: "standard" | "salmon" | null; salmonStrip?: unknown } = {}) =>
  render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={keep} dateLabel="Oct 10" palette={LIGHT} actions={actions}
                  glance={{ salmon }} salmonStrip={("salmonStrip" in over ? over.salmonStrip : STRIP) as never} family={over.family} />);
const has = (id: string) => screen.queryByTestId(id) !== null;

describe("(T1189) the family lines and the fold", () => {
  it("the salmon map: Salmon line first, the salmon block shown, the trout & char block folded away", () => {
    mount({ family: "salmon" });
    const lines = screen.getByTestId("family-lines");
    expect(lines.textContent).toMatch(/^Salmon: open.*Trout & char: open/);
    expect([has("salmon-block"), has("keep-strip")]).toEqual([true, false]);
    const fold = screen.getByTestId("family-fold");
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    expect(fold.getAttribute("aria-label")).toBe(fold.textContent);
    expect(fold.textContent).toMatch(/^Trout & char: open/);
  });

  it("the trout & char map: its line and block first, Salmon behind the fold", () => {
    mount({ family: "standard" });
    expect(screen.getByTestId("family-lines").textContent).toMatch(/^Trout & char: open.*Salmon: open$/);
    expect([has("salmon-block"), has("keep-strip")]).toEqual([false, true]);
    expect(screen.getByTestId("family-fold").textContent).toBe("Salmon: open");
  });

  it("the fold is a real control: a button, a 44 px area, its state announced, and it opens and shuts the other block", () => {
    mount({ family: "salmon" });
    const fold = screen.getByTestId("family-fold");
    expect(fold.getAttribute("role")).toBe("button");
    expect(hitArea(fold.getAttribute("data-hitslop")!)!.h).toBeGreaterThanOrEqual(44);
    fireEvent.click(fold);
    expect(screen.getByTestId("family-fold").getAttribute("aria-expanded")).toBe("true");
    expect([has("salmon-block"), has("keep-strip")]).toEqual([true, true]);
    fireEvent.click(screen.getByTestId("family-fold"));
    expect([screen.getByTestId("family-fold").getAttribute("aria-expanded"), has("keep-strip")]).toEqual(["false", false]);
  });

  it("the species list below is untouched by the fold", () => {
    mount({ family: "salmon" });
    expect([has("keep-otherfish"), has("glance:salmon"), has("glance:trout")]).toEqual([true, true, true]);
  });

  it("no map family given (a screen mounted alone): both blocks as before, no lines, no fold", () => {
    mount({});
    expect([has("family-lines"), has("family-fold"), has("salmon-block"), has("keep-strip")]).toEqual([false, false, true, true]);
  });

  it("no salmon bar (not offered, still coming, failed, none): nothing to switch, the page as it was", () => {
    mount({ family: "salmon", salmonStrip: null });
    expect([has("family-lines"), has("family-fold"), has("keep-strip")]).toEqual([false, false, true]);
  });
});
