/**
 * T377 — the regulations key is tappable: a tap on a class shows it alone on the map (`col.isolate`), the entry says so
 * (aria-pressed, the whole sentence), and the other classes' entries fade as their water does. Gear marks and not-fishable
 * are marks, not classes: never tappable.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { KEY_ISOLATE_WORDS, MAP_KEY } from "@app/core";
import { MapLegend } from "./shell/MapLegend";
import { LIGHT } from "./theme";

afterEach(cleanup);

const col = (regsLayer: "standard" | "salmon", isolated: string | null, isolate = vi.fn()) => ({
  flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer,
  salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: () => {}, isolated, isolate,
  layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: false } } },
}) as never;
// (T1211) the Map tab's key floats behind its chip: drawn, then opened
const show = (c: unknown) => {
  const r = render(<MapLegend col={c as never} conditions={false} palette={LIGHT} theme="light" mapDay={null} />);
  const chip = screen.queryByTestId("map-key-chip"); if (chip) fireEvent.click(chip);
  return r;
};
const entry = (label: string) => screen.getAllByTestId("legend-entry").find((e) => e.textContent === label)!;

describe("(T377) the tappable key", () => {
  it("a tap on a status asks the map for it alone; the marks are not tappable", () => {
    const isolate = vi.fn();
    show(col("standard", null, isolate));
    fireEvent.click(entry(MAP_KEY.status.own));
    expect(isolate).toHaveBeenCalledWith("own");
    fireEvent.click(entry("Closed"));
    expect(isolate).toHaveBeenLastCalledWith("closed");
    for (const m of [MAP_KEY.gear.fly, MAP_KEY.gear.bait, MAP_KEY.notFishing])
      expect(entry(m).getAttribute("role"), m).not.toBe("button");
    expect(entry(MAP_KEY.status.own).getAttribute("aria-label")).toBe(KEY_ISOLATE_WORDS.entry(MAP_KEY.status.own, false));
  });

  it("the class shown alone is pressed and says so whole; the others fade", () => {
    show(col("standard", "closed"));
    const closed = entry("Closed");
    expect(closed.getAttribute("aria-pressed")).toBe("true");
    expect(closed.getAttribute("aria-label")).toBe("Closed, shown alone on the map. Tap to show all the colours.");
    expect(getComputedStyle(closed).opacity).toBe("1");
    expect(getComputedStyle(entry(MAP_KEY.status.own)).opacity).toBe("0.4");
    expect(entry(MAP_KEY.status.own).getAttribute("aria-pressed")).toBe("false");
  });

  it("Salmon's classes the same way", () => {
    const isolate = vi.fn();
    show(col("salmon", "release", isolate));
    expect(entry(MAP_KEY.salmon.release).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(entry(MAP_KEY.salmon.open));
    expect(isolate).toHaveBeenCalledWith("open");
  });

  it("the key keeps its three rows and seven entries when tappable", () => {
    show(col("standard", "own"));
    expect(screen.getAllByTestId("legend-row")).toHaveLength(3);
    expect(screen.getAllByTestId("legend-entry")).toHaveLength(7);
  });
});

describe("(T896) the regulations key is always shown, with no fold", () => {
  it("no fold button in either mode, and the whole key is there", () => {
    for (const mode of ["standard", "salmon"] as const) {
      show(col(mode, null));
      expect(screen.queryByTestId("legend-fold")).toBeNull();
      expect(screen.getAllByTestId("legend-entry")).toHaveLength(7);
      cleanup();
    }
  });
});

// T1189 (owner 2026-11-28): the switch left the rail for the floating line, which is the Rules foot: the picker is the line's first
// cell, in front of the key chip, and the opened key holds the entries only (the switch is never a row of the key)
describe("(T425, T1189) the key holds the legend only; the Trout & char / Salmon switch is the line's picker beside it", () => {
  it("the switch is in the line, after the key chip (T1408: the chip is the first cell), in both modes; opened, the key's entries are the seven and no switch", () => {
    for (const mode of ["standard", "salmon"] as const) {
      show(col(mode, null));
      const line = screen.getByTestId("foot-line");
      expect([...line.querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid")).filter((id) => id === "regs-paint" || id === "map-key-chip"))
        .toEqual(["map-key-chip", "regs-paint"]);
      // `show` has opened the key: its card holds entries, and the switch is not among them
      expect(screen.getByTestId("map-key-card").querySelector('[data-testid="regs-paint"]')).toBeNull();
      cleanup();
    }
  });
});

describe("(T896) the key is visible at a phone's width", () => {
  it("390: no fold button, its three rows and all seven entries (the one-row desktop key is pictured, trout-1440.png)", () => {
    show(col("standard", null));
    expect(screen.queryByTestId("legend-fold")).toBeNull();
    expect(screen.getAllByTestId("legend-row")).toHaveLength(3);
    expect(screen.getAllByTestId("legend-entry")).toHaveLength(7);
  });
});

describe("(T396, T896) both modes' bars are the same three rows on a phone, nothing reserved", () => {
  it("no head or reserve, and no checked date in the key (owner 2026-11-20)", () => {
    for (const mode of ["standard", "salmon"] as const) {
      show(col(mode, null));
      expect(screen.getAllByTestId("legend-row"), mode).toHaveLength(3);
      expect(screen.queryByTestId("legend-fishery-head"), mode).toBeNull();
      expect(screen.queryByTestId("legend-reserve"), mode).toBeNull();
      expect(screen.queryByTestId("salmon-legend-source"), mode).toBeNull();
      cleanup();
    }
  });
});
