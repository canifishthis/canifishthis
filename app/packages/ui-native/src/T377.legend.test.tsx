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

  it("the whole key is there in both modes, with no fold: the waters, the gear, then the land", () => {
    const rows = (mode: "standard" | "salmon") => { show(col(mode, null)); const e = screen.getAllByTestId("legend-entry").map((x) => x.textContent); expect(screen.queryByTestId("legend-fold")).toBeNull(); cleanup(); return e; };
    const rest = [MAP_KEY.gear.fly, MAP_KEY.gear.bait, MAP_KEY.region, ...Object.values(MAP_KEY.land)];
    expect(rows("standard")).toEqual(["Closed", MAP_KEY.status.own, MAP_KEY.status.base, MAP_KEY.status.no_access, MAP_KEY.notFishing, ...rest]);
    expect(rows("salmon")).toEqual([MAP_KEY.salmon.open, MAP_KEY.salmon.release, MAP_KEY.salmon.closed, MAP_KEY.salmon.check, MAP_KEY.status.no_access, MAP_KEY.notFishing, ...rest]);
  });
});

// T1189 (owner 2026-11-28): the switch is at the Rules map's foot, in the card over the key's row, and never a row of the key
describe("(T425, T1189) the key holds the legend only; the Game fish / Salmon switch is the card's", () => {
  it("in both modes the switch is in the card, before the key's button; the opened key has no switch", () => {
    for (const mode of ["standard", "salmon"] as const) {
      show(col(mode, null));
      const card = screen.getByTestId("rules-map-card");
      expect([...card.querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid")).filter((id) => id === "regs-paint" || id === "map-key-chip"))
        .toEqual(["regs-paint", "map-key-chip"]);
      // `show` has opened the key: its card holds entries, and the switch is not among them
      expect(screen.getByTestId("map-key-card").querySelector('[data-testid="regs-paint"]')).toBeNull();
      cleanup();
    }
  });
});
