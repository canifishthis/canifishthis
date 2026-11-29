/**
 * (T1189, owner 2026-11-27 23:35 "S1, slimmer") THE CARD'S FAMILY LINES: with a game-fish bar on the page and a salmon side to it, the
 * Rules tab opens with two short lines (the map's family first), that family's block, and the other family's block behind a
 * real fold. The fold hides a block only when the block adds nothing but its year bar to its line (core `familyMore`): else it
 * is open on arrival. A salmon card still coming or failed is a line and a place in the layout, never a reflow. Where there is
 * no second block to order, the tab is as it was.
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

const vedder = (vedder1010 as unknown as RegsPage).keep as KeepVM;
/** the Vedder page with nothing on its game-fish side but a plain open year and one quota: the plain case */
const plain = { ...vedder, strip: { ...vedder.strip!, runs: [{ bits: 0, days: 365 }] },
  trout: { ...vedder.trout!, fold: { ...(vedder.trout as { fold: object }).fold, value: "2 a day", tone: "keep", date: null } } } as unknown as KeepVM;
const STRIP = (over: object = {}) => ({ title: "Salmon (DFO)", by: "dfo", status: "open", mark: "✓ ", word: "Open", when: "today", soon: null,
  generalTitle: "Game fish (B.C. rules)", legend: [{ drawn: "open", label: "open" }], runs: [{ drawn: "open", days: 365, gear: 0 }], ...over }) as never;
const actions: KeepActions = { onSheet() {}, onDay() {}, onTab() {}, onBook() {} };
const salmon = { row: { source: "dfo", thumb: "CO", name: SALMON_WORDS.title, value: "open", tone: "keep" }, card: () => <span>salmon card</span> } as const;

type Over = { keep?: KeepVM; family?: "standard" | "salmon" | null; salmonStrip?: unknown; glanceSalmon?: unknown; salmonWait?: { state: "loading" | "failed"; face: React.ReactNode } | null };
const mount = (o: Over = {}) =>
  render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={o.keep ?? plain} dateLabel="Oct 10" palette={LIGHT} actions={actions}
                  glance={{ salmon: ("glanceSalmon" in o ? o.glanceSalmon : salmon) as never }} salmonStrip={("salmonStrip" in o ? o.salmonStrip : STRIP()) as never}
                  family={o.family} salmonWait={o.salmonWait ?? null} />);
const has = (id: string) => screen.queryByTestId(id) !== null;
const order = (r: ReturnType<typeof render>) =>
  [...r.container.querySelectorAll("[data-testid='family-lines'],[data-testid='salmon-block'],[data-testid='salmon-wait'],[data-testid='keep-strip'],[data-testid='family-fold']")]
    .map((e) => e.getAttribute("data-testid")!.replace("salmon-wait", "salmon-block"));

describe("(T1189) the family lines and the fold", () => {
  it("the salmon map: Salmon line first, the salmon block shown, the plain trout & char block folded away", () => {
    mount({ family: "salmon" });
    expect(screen.getByTestId("family-lines").textContent).toBe("Salmon: openTrout & char: open, keep 2 a day");
    expect([has("salmon-block"), has("keep-strip")]).toEqual([true, false]);
    const fold = screen.getByTestId("family-fold");
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    expect(fold.getAttribute("aria-label")).toBe(fold.textContent);
    expect(fold.textContent).toBe("Trout & char: open, keep 2 a day");
  });

  it("the trout & char map: its line and block first, Salmon behind the fold", () => {
    mount({ family: "standard" });
    expect(screen.getByTestId("family-lines").textContent).toBe("Trout & char: open, keep 2 a daySalmon: open");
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
});

describe("(T1189) the fold hides nothing a reader must see: open on arrival when the block holds more than its line", () => {
  it("the Vedder trout block carries gear marks on its bar: open by default from the salmon map, and the reader can still shut it", () => {
    mount({ keep: vedder, family: "salmon" });
    expect([screen.getByTestId("family-fold").getAttribute("aria-expanded"), has("keep-strip")]).toEqual(["true", true]);
    fireEvent.click(screen.getByTestId("family-fold"));
    expect([screen.getByTestId("family-fold").getAttribute("aria-expanded"), has("keep-strip")]).toEqual(["false", false]);
  });
  it("a release-only salmon answer: open by default from the trout map; the line says release only", () => {
    mount({ family: "standard", salmonStrip: STRIP({ status: "release", word: "Release only" }) });
    expect(screen.getByTestId("family-fold").textContent).toBe("Salmon: release only");
    expect([screen.getByTestId("family-fold").getAttribute("aria-expanded"), has("salmon-block")]).toEqual(["true", true]);
  });
  it("a salmon next change rides on both lines; a plain open year with a closing date stays folded", () => {
    mount({ family: "standard", salmonStrip: STRIP({ soon: { kind: "soon", text: "Closes Dec 5" } }) });
    expect(screen.getByTestId("family-fold").textContent).toBe("Salmon: open, closes Dec 5");
    expect(screen.getByTestId("family-lines").textContent).toContain("Salmon: open, closes Dec 5");
    expect(screen.getByTestId("family-fold").getAttribute("aria-expanded")).toBe("false");
  });
  it("a trout all-release table says release only on its line", () => {
    const rel = { ...plain, trout: { ...plain.trout!, fold: { name: "Trout and char", value: "Release", tone: "release", date: null } } } as unknown as KeepVM;
    mount({ keep: rel, family: "salmon" });
    expect(screen.getByTestId("family-fold").textContent).toBe("Trout & char: open, release only");
    expect(screen.getByTestId("family-fold").getAttribute("aria-expanded")).toBe("true");
  });
});

describe("(T1189) the salmon side still coming or failed: a line and a place, no reflow", () => {
  const face = <span data-testid="pending-face">Salmon rules: still loading</span>;
  it("coming: the salmon line says it is checking, and the elements stand where the loaded page puts them", () => {
    const loaded = order(mount({ family: "salmon" }));
    cleanup();
    const r = mount({ family: "salmon", salmonStrip: null, glanceSalmon: null, salmonWait: { state: "loading", face } });
    expect(screen.getByTestId("family-lines").textContent).toBe("Salmon: checking…Trout & char: open, keep 2 a day");
    expect(order(r)).toEqual(loaded);
    expect(has("pending-face")).toBe(true);
  });
  it("coming, from the trout map: same order as loaded, the wait shown under a fold row that is not a control", () => {
    const loaded = order(mount({ family: "standard" }));
    cleanup();
    const r = mount({ family: "standard", salmonStrip: null, glanceSalmon: null, salmonWait: { state: "loading", face } });
    const fold = screen.getByTestId("family-fold");
    expect(fold.textContent).toBe("Salmon: checking…");
    expect([fold.getAttribute("role"), fold.getAttribute("aria-expanded"), has("pending-face")]).toEqual([null, null, true]);
    fireEvent.click(fold);
    expect(has("pending-face")).toBe(true);   // the Try again cannot be folded away
    expect(order(r)).toEqual(["family-lines", "keep-strip", "family-fold", "salmon-block"]);
    expect(loaded.slice(0, 3)).toEqual(["family-lines", "keep-strip", "family-fold"]);
  });
  it("coming then landed (a plain salmon answer): what was open while it came stays open, the order is the same, and now the reader may shut it", () => {
    const wait = { family: "standard" as const, salmonStrip: null, glanceSalmon: null, salmonWait: { state: "loading" as const, face } };
    const r = mount(wait);
    const coming = order(r);
    r.rerender(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={plain} dateLabel="Oct 10" palette={LIGHT} actions={actions}
                        glance={{ salmon: salmon as never }} salmonStrip={STRIP()} family="standard" salmonWait={null} />);
    expect(order(r)).toEqual(coming);
    const fold = screen.getByTestId("family-fold");
    expect([fold.getAttribute("role"), fold.getAttribute("aria-expanded"), has("salmon-block")]).toEqual(["button", "true", true]);
    fireEvent.click(fold);
    expect([screen.getByTestId("family-fold").getAttribute("aria-expanded"), has("salmon-block")]).toEqual(["false", false]);
  });
  it("failed is said on the line, and the face (its Try again) stays reachable", () => {
    mount({ family: "salmon", salmonStrip: null, glanceSalmon: null, salmonWait: { state: "failed", face: <button data-testid="retry">Try again</button> } });
    expect(screen.getByTestId("family-lines").textContent).toBe("Salmon: couldn’t loadTrout & char: open, keep 2 a day");
    expect(has("retry")).toBe(true);
  });
});

describe("(T1189) where there is no salmon block to order, the tab is as it was", () => {
  it("no salmon strip, no DFO row, no wait (none, not offered, tidal): no lines, no fold", () => {
    mount({ family: "salmon", salmonStrip: null, glanceSalmon: null });
    expect([has("family-lines"), has("family-fold"), has("keep-strip")]).toEqual([false, false, true]);
  });
  it("a bare DFO status without a year bar is a block to order: lines say its word", () => {
    mount({ family: "salmon", salmonStrip: null, glanceSalmon: { ...salmon, row: { ...salmon.row, value: "closed", tone: "closed" } } });
    expect(screen.getByTestId("family-lines").textContent).toBe("Salmon: closedTrout & char: open, keep 2 a day");
    expect(has("salmon-bare")).toBe(true);
  });
});
