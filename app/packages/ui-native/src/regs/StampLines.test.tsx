/**
 * (T1563, owner 2026-12-13 "A Sub-line on each row") the stamp sub-line under a trout table row and under the Salmon head:
 * the whole sentence "You need <stamp ›> <when>" (core's `stampLine`), the link opening the Licence tab, none where a row
 * has none. Words are the stored licence answer's (the strings here are what `stamps.py` writes).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { salmonCard, stampLine, troutOf, type RegsInputs, type Tab, type TroutValue, type TroutVM, type SalmonFacts } from "@app/core";
import vectors from "../../../../fixtures/trout/trout-vectors.generated.json";
import { LIGHT } from "../theme";
import type { KeepActions } from "./LineText";
import { SalmonCard } from "./SalmonCard";
import { StampLines } from "./StampLines";
import { TroutCard } from "./TroutCard";
import { TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const ST = { doc: "steelhead_stamp", act: "targeting" as const, name: "Steelhead Conservation Surcharge Stamp", when: "Only if you fish for steelhead, even to release them" };
const SALMON = { doc: "salmon_stamp", act: "retaining" as const, name: "Conservation Surcharge Stamp for salmon", when: "Only if you keep salmon (not kokanee)" };
const tabs: Tab[] = [];
const actions: KeepActions = { onSheet() {}, onTab: (t) => tabs.push(t), onBook() {} };

describe("StampLines", () => {
  it("says each stamp whole, and draws nothing for none", () => {
    render(<StampLines lines={[stampLine(ST)]} palette={LIGHT} actions={actions} testID="s" />);
    expect(screen.getByTestId("s").textContent).toBe("You need Steelhead Conservation Surcharge Stamp › only if you fish for steelhead, even to release them");
    cleanup();
    const { container } = render(<StampLines lines={[]} palette={LIGHT} actions={actions} />);
    expect(container.textContent).toBe("");
  });
});

describe("the trout table: a row with a stamp says it under the row", () => {
  const c = (vectors as unknown as { cases: readonly { name: string; day: string; frame: TroutValue | null }[] }).cases.find((x) => x.frame)!;
  const [month, day] = c.day.split("-").map(Number) as [number, number];
  const vm = troutOf({ trout: c.frame, rules: { has: () => true }, frames: { rows: { rows: { length: 1e6 } } } } as unknown as RegsInputs, { month, day }, { month, day }) as TroutVM;
  const first = vm.boxes[0]!.rows[0]!;
  const stamped: TroutVM = { ...vm, boxes: [{ ...vm.boxes[0]!, rows: [{ ...first, stamps: [stampLine(ST)] }, ...vm.boxes[0]!.rows.slice(1)] }, ...vm.boxes.slice(1)] };
  it("the sub-line is under that row alone", () => {
    render(<TroutCard t={stamped} sources={TEST_TROUT_SOURCES} palette={LIGHT} actions={actions} />);
    const line = screen.getByTestId(`stamp:${first.key}`);
    expect(line.textContent).toBe("You need Steelhead Conservation Surcharge Stamp › only if you fish for steelhead, even to release them");
    expect(screen.getAllByTestId(/^stamp:/)).toHaveLength(1);
    fireEvent.click(within(line).getByText("Steelhead Conservation Surcharge Stamp ›"));
    expect(tabs).toEqual(["licence"]);
  });
  it("none where no row has one", () => {
    render(<TroutCard t={vm} sources={TEST_TROUT_SOURCES} palette={LIGHT} actions={actions} />);
    expect(screen.queryAllByTestId(/^stamp:/)).toHaveLength(0);
  });
});

describe("the Salmon card: the head says the group's stamp", () => {
  const all = (v: number) => [[0, v], [0, v], [0, v], [0, v], [0, v]];
  const facts: SalmonFacts = {
    handles: "0".repeat(16), chains: 2, chainOf: () => 0,
    payload: { format: "salmon/4", credit: "DFO", default: 0, regions: {},
               verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }, { s: "open", t: "2 per day (Jul 1–Aug 31)" }, { s: "closed", t: "No fishing for salmon" }],
               gears: [], chains: [{ r: [], w: "", l: [], sp: all(0), g: [0, -1], m: [0, 3] }, { r: [], w: "", l: [], sp: all(0), g: [0, -1], m: [0, 3] }], unmapped: [] },
  };
  const card = salmonCard(facts, { sids: [101], item: null }, new Date(2026, 6, 20));
  it("is under the head, before the rows", () => {
    render(<SalmonCard card={card} palette={LIGHT} stamps={[stampLine(SALMON)]} actions={actions} />);
    const line = screen.getByTestId("stamp:salmon");
    expect(line.textContent).toBe("You need Conservation Surcharge Stamp for salmon › only if you keep salmon (not kokanee)");
    expect(screen.getByTestId("salmon-card").firstElementChild!.nextElementSibling!.contains(line)).toBe(true);
  });
  it("none without stamps", () => {
    render(<SalmonCard card={card} palette={LIGHT} />);
    expect(screen.queryByTestId("stamp:salmon")).toBeNull();
  });
});
