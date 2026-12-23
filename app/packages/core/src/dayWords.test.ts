import { describe, expect, it } from "vitest";
import { sayDay, sayPageDay } from "./dayWords";

describe("(T1670) the page's day, said once", () => {
  const vm = { title: "Here, {day}", rows: [{ says: "after keeping 2, stop fishing this river today" }], n: 4, open: null };
  it("fills the slot everywhere in a view model and leaves other words alone", () => {
    expect(sayDay(vm, "on Jul 20")).toEqual({ title: "Here, on Jul 20", rows: [{ says: "after keeping 2, stop fishing this river today" }], n: 4, open: null });
  });
  it("on the Regulations page a stored line's 'today' is the page's day too", () => {
    expect(sayPageDay(vm, "on Jul 20")).toEqual({ title: "Here, on Jul 20", rows: [{ says: "after keeping 2, stop fishing this river on Jul 20" }], n: 4, open: null });
    expect(sayPageDay("Kept 2 elsewhere today?", "on Jul 20")).toBe("Kept 2 elsewhere on Jul 20?");
  });
  it("a part that names no day comes back as the same object; the real day's own words (capital 'Today’s') stay", () => {
    const row = { says: "Keep 2" }, out = sayPageDay({ row, head: "Today’s prices" }, "on Jul 20");
    expect(out.row).toBe(row);
    expect(out.head).toBe("Today’s prices");
  });
});
