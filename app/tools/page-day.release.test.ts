/**
 * (T1670, owner 2026-12-22: "Should have date be defined one place that propogates through all words in all pages like
 * this") A PAGE FOR A PICKED DAY NEVER SAYS "TODAY" ABOUT IT. The pages, their sheets (every sheet a page or a sheet opens)
 * and the salmon cards, built as the app builds them, for a day that is not today: no "today" but the angler's own fishing
 * day, and no `{day}` slot left unfilled, on that day or on today.
 *   The fixture release always; the release `RELEASE_DIR` names as well (Tier 2), a sample of its parts.
 */
import { describe, expect, it } from "vitest";
import { buildRegsPage, closeForFinfish, gearIfFished, licenceIfFished, parseSheetKey, salmonStripOf, tapDay, withDrawnSources, withSalmonSheets, type Day, type SheetKey } from "@app/core";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";
import { DEFAULT_WHO, pageSubjectOf, salmonCardFor } from "@app/ui";
import type { ReleaseLoader } from "@app/data/release";
import { openMiniRelease, openRegsFixture } from "@app/data/release/node";
import { namedRelease, openReleaseDir } from "../conformance/src/fixtureRelease";

const TODAY = { month: 12, day: 22, year: 2026 };
/** the angler's own fishing day, not the page's (`dayWords.ts`): "Fished elsewhere today?", "stop fishing this river today" */
const ANGLERS_DAY = [/\b(?:elsewhere|anywhere else) today\b/gi, /\bmore than one water today\b/gi, /\bstop fishing [^.;]*? today\b/gi, /\bShared with all of [^.]* today\b/g,
  /\byou fish today\b/gi, /\bnone from other (?:streams|lakes) today\b/gi, /\bNone more from [^.]* today\b/g, /\bToday’s prices\b/g];

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) {
    // a Line is read whole, as the reader does
    if (v.length && v.every((r) => !!r && typeof r === "object" && "t" in r)) out.push(v.map((r: { s?: unknown }) => (typeof r.s === "string" ? r.s : "")).join(""));
    v.forEach((x) => strings(x, out));
  // a trout row keeps its payload sheet (`TroutRowVM.sheet`): drawn only through its `tf:` sheet, which is read here
  } else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => { if (k !== "sheet") strings(x, out); });
  return out;
}
const wrong = (all: readonly string[], picked: boolean): string[] => [...new Set(all.filter((s) => s.includes("{day}")
  || (picked && /\btoday\b/i.test(ANGLERS_DAY.reduce((t, re) => t.replace(re, ""), s)))))];

async function said(open: () => ReleaseLoader, pick: (n: number) => boolean, day: Day): Promise<{ readonly pages: number; readonly bad: readonly string[] }> {
  const loader = open(), store = await openRegsStore(loader);
  const picked = day.month !== TODAY.month || day.day !== TODAY.day, on = new Date(TODAY.year, day.month - 1, day.day, 12);
  const bad = new Set<string>();
  let pages = 0, n = 0;
  for (const row of await (await store.core()).all("SELECT item_id FROM item ORDER BY ord")) {
    const item = String(row.item_id), ord = await store.itemOrd(item);
    if (ord === null || !(await store.parts(ord)).length) continue;
    if (!pick(n++)) continue;
    const inp = await loadRegsInputs(store, { kind: "part", item, partIx: 0 }, day, tapDay(day, TODAY.year).weekday, TODAY.year);
    const card = await salmonCardFor(loader, store, { subject: pageSubjectOf(inp)!, akey: inp.key?.akey ?? null }, on, new Date(TODAY.year, TODAY.month - 1, TODAY.day, 12));
    const built = buildRegsPage(inp, { today: TODAY, who: DEFAULT_WHO });
    const page = card ? closeForFinfish(built, card.finfish) : built;
    const vms: unknown[] = [{ ...page, sheet: null }, card, card && salmonStripOf(card, page.keep.strip), gearIfFished(inp, TODAY), licenceIfFished(inp, DEFAULT_WHO, TODAY)];
    // every sheet the page opens, and every sheet those open
    const sheet = withSalmonSheets(withDrawnSources(page, [page.keep, page.gear, page.methods, page.licence], inp.rules, card?.book ?? [], card), card);
    const seen = new Set<string>(), queue = strings(vms).concat("sp:CH", "sp:CO", "sp:CH|src", "sp:CO|src");
    while (queue.length) {
      const k = queue.pop()!;
      if (parseSheetKey(k) === null || seen.has(k)) continue;
      seen.add(k);
      const vm = sheet(k as SheetKey);
      if (vm) { vms.push(vm); queue.push(...strings(vm)); }
    }
    pages++;
    wrong(strings(vms), picked).forEach((s) => bad.add(`${item}: ${s}`));
  }
  return { pages, bad: [...bad] };
}

describe("(T1670) a page says the day it answers for", () => {
  const live = namedRelease();
  const releases = [["the Regulations fixture", () => openRegsFixture(), () => true] as const,
                    ["the mini release", () => openMiniRelease(), () => true] as const,
                    ...(live ? [["the named release", () => openReleaseDir(live), (n: number) => n % 400 === 7] as const] : [])];
  // MUTATION: a word that says "today" about the page's day ("Here, today"), or a view model no one fills ("{day}")
  it.each(releases.flatMap(([name, open, pick]) => [{ month: 8, day: 1 }, { month: 5, day: 15 }, { month: 12, day: 22 }].map((d) => [name, d, open, pick] as const)))(
    "%s on %o", async (_n, day, open, pick) => {
      const r = await said(open, pick, day);
      expect(r.pages).toBeGreaterThan(0);
      expect(r.bad).toEqual([]);
    }, 240_000);
});
