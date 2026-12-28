/**
 * (T1672) A B.C. CHILD'S WHOLE PAGE asks for no stamp: over the fixture states' real pages, the Keep tab and every sheet it opens,
 * and the Licence tab, name no document the stored answer does not list for them; the same states' adult pages do name
 * them (so the hold can fail), and lose nothing. The Licence tab's own lines are pinned in core `licence.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { buildRegsPage, type RegsPage, type SheetKey, type Who } from "@app/core";
import { EDGE_FIXTURE_STATES, FIXTURE_STATES, STYLE_FIXTURE_STATES, sheetKeysOf } from "./fixtures";
import { ADULT_RESIDENT, inputsOf, parityGate, requestOf, taps } from "./golden";

const gate = await parityGate();
const STATES = [...new Set<string>([...FIXTURE_STATES, ...STYLE_FIXTURE_STATES, ...EDGE_FIXTURE_STATES])].filter((id) => !(id in (taps().gone ?? {}))).sort();
const CHILD: Who = { age: "u16", residency: "resident" };

/** Every drawn word that asks for a stamp or a conservation licence, on the page and its sheets. */
function asked(page: RegsPage): string[] {
  const t = page.keep.trout;
  const keys = [...sheetKeysOf(page), ...(t?.kind === "table" ? t.boxes.flatMap((b) => b.rows.map((r) => `tf:${r.key}`)) : [])];
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") { if (/Surcharge Stamp|Steelhead Stamp|Sturgeon Conservation Licence/.test(v)) out.push(v); }
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk([page.keep, page.licence, keys.filter((k) => !k.startsWith("gl:") && !k.startsWith("rule:")).map((k) => page.sheet(k as SheetKey))]);
  return out;
}

describe.skipIf(gate.skip)("(T1672) a B.C. child's page", () => {
  it("asks for no stamp or conservation licence on any fixture state, where the adult's does", async () => {
    const child: Record<string, string[]> = {}; let adult = 0;
    for (const id of STATES) {
      const inp = await inputsOf(id);
      if (!inp) continue;
      const at = { today: requestOf(id).today, pid: id };
      const said = asked(buildRegsPage(inp, { ...at, who: CHILD }));
      if (said.length) child[id] = said;
      if (asked(buildRegsPage(inp, { ...at, who: ADULT_RESIDENT })).length) adult++;
    }
    expect(child).toEqual({});
    expect(adult).toBeGreaterThan(5);
  });
});
