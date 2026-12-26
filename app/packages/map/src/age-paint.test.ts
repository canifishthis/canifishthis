/** T2008 — red stripes and a red border on the lakes closed to most anglers 16 and over, on the Rules map only. */
import { describe, expect, it } from "vitest";
import { withAgeClosed, type AgeClosed, type StatusIndex } from "@app/core";
import { statusInput } from "./colouring";
import { generatedImages } from "./images";
import { AGE_HATCH, AGE_LAYERS, ageCreekPaint, agePaint, markShownIn } from "./paint";
import { NO_VALUES, resolveTheme, themeNames, type StatusDay } from "./style";

const H = "0123456789abcdef";
/** sections 0 and 4 are closed to an age all year */
const file: AgeClosed = { handles: H, sections: [0, 4], closedOn: (s) => s === 0 || s === 4, yearOf: (s) => (s === 0 || s === 4 ? 0 : null), yearClosedOn: () => true };
/** every section has its own rules; section 4's profile is closed to everyone in May */
const INDEX = withAgeClosed({
  handles: H, reachDigest: H, sections: 2, waters: 0, profiles: 2, profileOf: (s: unknown) => (Number(s) === 4 ? 1 : 0),
  profileCodeOn: (p: number, on: Date) => (p === 1 && on.getMonth() === 4 ? "closed" : "own"), codeOn: () => "own", waterCodeOn: () => "own",
} as unknown as StatusIndex, file);
const day = (m: number, only: "own" | "closed" | null = null) => statusInput({ index: INDEX, day: new Date(2026, m, 10), only }).values() as StatusDay;
const t = resolveTheme("light");
const paint = (status: StatusDay, mode = "profile") => agePaint("stripes", mode, t, { ...NO_VALUES, status })["fill-opacity"];

describe("the lakes closed to most anglers 16 and over (T2008)", () => {
  it("stripes only on that day's labels, over a water that is open to some", () => {
    const july = day(6), may = day(4);
    expect(paint(july)).toEqual(["case", ["in", ["coalesce", ["feature-state", "p"], ""], ["literal", july.aged]], 1, 0]);
    // in May section 4 is closed to everyone: solid red says it, with no stripes
    expect(may.aged!.every((l) => may.own.includes(l))).toBe(true);
    expect(may.closed.length).toBeGreaterThan(0);
  });
  it("a class shown alone from the key: the stripes stay with their lake's colour and go with it", () => {
    expect(day(6, "own").aged).toEqual(day(6).aged);
    expect(day(6, "closed").aged).toBeUndefined();
  });
  it("nowhere on the Salmon, Conditions and Facts maps, nor with no day read", () => {
    expect([paint(day(6), "salmon"), paint(day(6), "standing"), paint(day(6), "runs"), agePaint("edge", "profile", t)["line-opacity"]]).toEqual([0, 0, 0, 0]);
    expect(["profile", "salmon", "standing", "runs", "plain"].filter((m) => markShownIn("age", m, "lake"))).toEqual(["profile"]);
  });
  it("a creek: red stripes across its line on the same labels, never on one with no access, and on the Rules map only", () => {
    const d = day(6), op = (mode: string) => ageCreekPaint(mode, t, { ...NO_VALUES, status: d })["line-opacity"];
    expect(op("profile")).toEqual(["case", ["in", ["coalesce", ["feature-state", "p"], ""], ["literal", d.aged]], 1, 0]);
    expect([op("salmon"), op("standing"), op("runs")]).toEqual([0, 0, 0]);
    for (const th of themeNames()) {
      const tk = resolveTheme(th), p = ageCreekPaint("profile", tk);
      expect([p["line-color"], p["line-dasharray"]]).toEqual([tk["color.status.closed"], [1.5, 1.5]]);
      expect(tk["dash.cue.age"]).not.toEqual(tk["dash.cue.closed"]);
    }
  });
  it("the stripes' image is made in every theme, and the border is that theme's closed colour", () => {
    for (const th of themeNames()) {
      expect([th, generatedImages(th).some((g) => g.id === AGE_HATCH)]).toEqual([th, true]);
      expect(agePaint("edge", "profile", resolveTheme(th))["line-color"]).toBe(resolveTheme(th)["color.status.closed"]);
    }
    expect(AGE_LAYERS).toEqual({ stripes: "lake-age-stripes", edge: "lake-age-edge", creek: "stream-age" });
  });
});
