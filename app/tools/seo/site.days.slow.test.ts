/**
 * (T1042) A WATER PAGE'S DESCRIPTION IS THE SAME ON EVERY DAY OF THE YEAR, over the committed regs fixture: every water's
 * model built for every 3rd day (independent review: 18 of 58 waters changed on 24 days). Moved out of `site.test.ts` into
 * the slow tier (T1493 step 1: it runs over the 60 s cap): it reads the fixture store, not the built site.
 */
import { describe, expect, it } from "vitest";
import { openFixture } from "./fixture";
import { buildDayOf, listWaterOrds, waterModel } from "./model";
import { descriptionOf } from "./html";

describe("(T1042) a description over the year", () => {
  it("(T1042) a description is the SAME on every day of the year (independent review: 18 of 58 waters changed on 24 days)", async () => {
    const { store } = await openFixture();
    const ords = await listWaterOrds(store);
    const seen = new Map<number, Set<string>>(), sizes: string[] = [];
    // every 3rd day of a leap-free year, from Jan 1 (the strip's own year); the fixture's waters are few, a model is a store read
    for (let d = 0; d < 365; d += 3) {
      const on = buildDayOf(new Date(2026, 0, 1 + d, 12));
      for (const ord of ords) {
        const m = await waterModel(store, null, ord, on);
        if (!m) continue;
        (seen.get(ord) ?? seen.set(ord, new Set()).get(ord)!).add(descriptionOf(m));
        for (const p of m.parts) for (const sct of p.sections) for (const i of sct.items) if (/·\s*·/.test(i.text)) sizes.push(i.text);
      }
    }
    expect([...seen].filter(([, v]) => v.size !== 1).map(([o, v]) => [o, [...v]])).toEqual([]);
    expect(seen.size).toBeGreaterThan(20);
    expect(sizes).toEqual([]);   // no "· ·" in a row ("Kokanee · 5 a day · · size limit")
  }, 600_000);
});
