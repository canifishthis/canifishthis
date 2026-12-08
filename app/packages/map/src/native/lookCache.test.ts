import { describe, expect, it } from "vitest";
import { LookCache } from "./lookCache";

describe("LookCache (T1303 B)", () => {
  const gauges = {}, pins = {};
  it("gives a kept look back while its ref inputs are the very same objects", () => {
    const c = new LookCache<{ id: number }, string>();
    const a = { id: 1 };
    c.put("rules", [gauges, pins], a);
    expect(c.get("rules", [gauges, pins])).toBe(a);
    expect(c.get("rules", [{}, pins])).toBeNull();      // a gauge tick: composed again
    expect(c.get("rules", [gauges])).toBeNull();
    expect(c.get("conditions", [gauges, pins])).toBeNull();
  });
  it("keeps only the newest looks; a hit counts as use", () => {
    const c = new LookCache<{ id: number }, string>(2);
    c.put("a", [], { id: 1 }); c.put("b", [], { id: 2 });
    expect(c.get("a", [])).not.toBeNull();   // a is now newer than b
    c.put("c", [], { id: 3 });
    expect(c.get("b", [])).toBeNull();
    expect(c.get("a", [])).not.toBeNull();
    expect(c.size).toBe(2);
  });
  it("keeps the shown pass only for the same lab, corridors and theme", () => {
    const c = new LookCache<{ id: number }, string>();
    const l = { id: 1 }, lab = {}, cor = {};
    c.put("k", [], l);
    expect(c.shownFor(l, lab, cor, "light")).toBeUndefined();
    c.keepShown(l, lab, cor, "light", "S");
    expect(c.shownFor(l, lab, cor, "light")).toBe("S");
    expect(c.shownFor(l, lab, cor, "dark")).toBeUndefined();
    expect(c.shownFor(l, {}, cor, "light")).toBeUndefined();
    expect(c.shownFor({ id: 1 }, lab, cor, "light")).toBeUndefined();
  });
});
