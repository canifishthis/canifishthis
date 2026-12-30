/**
 * (T1793, owner 2026-12-22: "they are 2 different rulesets... Can have no salmon but yes game fish. Not vise versa theo game fish closure
 * means salmon closed too.") ONE WATER, ONE DAY, THE SAME TWO ANSWERS EVERYWHERE. Every place that says whether a water is open is asked
 * about the same stretch on the same day, built as the app and the website build it, and must say what core says (`sectionAnswers`):
 *
 *   the water's page (`closeForFinfish`) and its Salmon card · a fish opened from the page · the map, Rules and Salmon (the labels and day
 *   sets its paint reads) · (T2101) the part's row in the list of parts (`partAnswers`) · a search row's dots (`waterAnswers`) · the website's page (`appPage`)
 *
 * Over every part of the mini release's waters, with its own DFO file and with an invented one that closes every second stretch's water to
 * all fishing from June to August; and over the release `RELEASE_DIR` names (Tier 2): a sample, and every water DFO closes to all fishing on one of the days.
 */
import { describe, expect, it } from "vitest";
import {
  buildRegsPage, closeForFinfish, closesAtNoon, finfishDayLabels, finfishOfSections, partAnswers, parseSheetKey, SALMON_MAP_STATUSES, salmonBankLabels, salmonStripOf, SALMON_WORDS, sectionAnswers, tapDay, waterAnswers,
  type RegsPage, type SalmonFacts, type SectionAnswers, type SheetKey, type StatusIndex,
} from "@app/core";
import type { ReleaseLoader } from "@app/data/release";
import { openMiniRelease } from "@app/data/release/node";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";
import { salmonInput, statusInput, type ChannelInput } from "../packages/map/src/colouring";
import { DEFAULT_WHO, pageSubjectOf, partOpenBut, salmonCardFor } from "@app/ui";
import { namedRelease, openReleaseDir } from "../conformance/src/fixtureRelease";
import { dfoClosing } from "./seo/fixture";
import { appPage, buildDayOf } from "./seo/model";

const DAYS = [[1, 15], [5, 20], [7, 19], [8, 31], [9, 1], [11, 1]].map(([m, d]) => new Date(2026, m! - 1, d!, 12));

/** What a map view paints a stretch in: the day's sets that hold its label. `aged` (T2008) is no answer of its own: it marks a
 *  stretch closed to most anglers by age, on top of the open answer it must stand beside (held where the maps are compared). */
const paintedIn = (input: ChannelInput, label: unknown): string[] =>
  Object.entries(input.values() as unknown as Record<string, readonly unknown[]>)
    .flatMap(([set, labels]) => (set !== "none" && set !== "aged" && Array.isArray(labels) && labels.includes(label) ? [set] : []));

/** Whether the Rules map paints DFO's closure over a stretch of this salmon label. */
const paintsShut = (rules: ChannelInput, sp: unknown): boolean => ((rules.values() as { finfish?: readonly unknown[] }).finfish ?? []).includes(sp);

/** The fish the page opens, and whether each one's sheet gives an answer for the day (a "Sources" tab stands behind an answer). */
function fishAnswers(book: RegsPage, page: RegsPage): { asked: number; answered: string[] } {
  const keys = new Set<string>();
  const walk = (v: unknown): void => {
    if (typeof v === "string") { if (/^(sp|tf|other):/.test(v) && parseSheetKey(v) !== null) keys.add(v); }
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk({ ...book, sheet: null });
  const said = (key: string): boolean => {
    const vm = page.sheet(key as SheetKey);
    return vm !== null && (!key.startsWith("sp:") || !!vm.tabs || /\bkeep\b/i.test(JSON.stringify(vm.sub ?? "")));
  };
  return { asked: keys.size, answered: [...keys].filter(said) };
}

interface Tally { readonly wrong: string[]; readonly seen: Set<string>; parts: number; listed: number; notForAll: number; tbd: number; fish: number; dfoShut: number; rows: number }

/** The one word a page says of its stretches' game fish; null where they do not all say one thing (then the page cannot be held to it). */
function pageWord(all: readonly SectionAnswers[]): "open" | "closed" | null {
  const words = new Set(all.map((a) => (a.gameFish === "closed" || a.book === "closed" ? "closed" : a.gameFish === null ? null : "open")));
  return words.size === 1 ? [...words][0]! : null;
}

async function ask(loader: ReleaseLoader, facts: SalmonFacts, index: StatusIndex, pick: (n: number) => boolean): Promise<Tally> {
  const store = await openRegsStore(loader), t: Tally = { wrong: [], seen: new Set(), parts: 0, listed: 0, notForAll: 0, tbd: 0, fish: 0, dfoShut: 0, rows: 0 };
  const salmon = { regionsOf: loader.regionsOf.bind(loader), salmon: async () => facts };
  const app = Object.assign(Object.create(loader) as ReleaseLoader, salmon);
  const banks = salmonBankLabels(facts);
  // a sample holds every water with a stretch DFO shuts to all fishing on one of the days: they are few, and the ones the closure decides
  const core = await store.core(), dfoShut = new Set<string>(), shutChains = new Set(DAYS.flatMap((on) => finfishDayLabels(facts, on)));
  for (let sid = 0; sid < index.sections; sid++) {
    if (!shutChains.has(`s${facts.chainOf(sid)}`)) continue;
    for (const r of await core.all("SELECT i.item_id AS item FROM item_section s JOIN item i ON i.ord = s.ord WHERE s.sid = ?", sid)) dfoShut.add(String(r.item));
  }
  let n = 0;
  for (const row of await core.all("SELECT item_id FROM item ORDER BY ord")) {
    const item = String(row.item_id), ord = await store.itemOrd(item);
    if ((!pick(n++) && !dfoShut.has(item)) || ord === null) continue;
    const parts = await store.parts(ord), nav = await store.navRows(ord);
    for (const on of DAYS) {
      const day = { month: on.getMonth() + 1, day: on.getDate() }, year = on.getFullYear(), pages: string[] = [];
      const rules = statusInput({ index, day: on }, { facts, day: on }), salmonMap = salmonInput({ facts, day: on }, { index });
      for (const part of parts) {
        const sids = nav.sections.filter((s) => s.partIx === part.partIx).map((s) => s.sid);
        if (!sids.length) continue;
        const at = `${item}#${part.partIx} ${day.month}/${day.day}`, differ = (who: string, says: unknown, core: unknown) => {
          if (JSON.stringify(says) !== JSON.stringify(core)) t.wrong.push(`${at} ${who}: ${JSON.stringify(says)}, core ${JSON.stringify(core)}`);
        };
        const all = sids.map((s) => sectionAnswers(index, facts, s, on)), word = pageWord(all);
        t.parts++;

        // the map: each stretch in the colour core names, on both views
        sids.forEach((sid, i) => {
          const a = all[i]!, sp = salmonMap.labels.label(sid), bank = banks.get(sid);
          differ("the Rules map", paintsShut(rules, sp) ? ["closed"] : paintedIn(rules, rules.labels.label(sid)), a.gameFish === null ? [] : [a.gameFish]);
          const p = rules.labels.label(sid);
          if (((rules.values() as { aged?: readonly unknown[] }).aged ?? []).includes(p)) {
            differ("the age stripes stand on an open answer", paintedIn(rules, p).some((s) => s === "own" || s === "base"), true);
          }
          if (a.salmon[0] !== "no_access") {
            const inks = new Set([...paintedIn(salmonMap, sp), ...(bank && paintedIn(salmonMap, sp).length ? paintedIn(salmonMap, bank.slice(1)) : [])]);
            differ("the Salmon map", SALMON_MAP_STATUSES.filter((s) => inks.has(s)), a.salmon);
          }
          if (a.byDfo) t.dfoShut++;
          // his rule: a game fish closure closes salmon too, and never the other way about
          if (a.gameFish === "closed" && a.salmon.some((s) => s !== "closed")) t.wrong.push(`${at}: game fish closed, salmon ${a.salmon.join(" and ")}`);
          for (const s of a.salmon) if (s !== "no_access") t.seen.add(`game fish ${a.gameFish === "closed" ? "closed" : "open"}, salmon ${s === "release" ? "open" : s}`);
        });

        // the water's page, as the water screen makes it
        const inputs = await loadRegsInputs(store, { kind: "part", item, partIx: part.partIx }, day, tapDay(day, year).weekday, year);
        const book = buildRegsPage(inputs, { today: { ...day, year }, who: DEFAULT_WHO });
        const dfo = finfishOfSections(facts, sids, on), page = closeForFinfish(book, dfo.finfish, dfo.finfishYear);
        if (page.status === "open" || page.status === "closed") { differ("the page", page.status, word); pages.push(page.status); }
        else differ(`the page (${page.status})`, null, word);

        // its Salmon card: one word for the stretches the page holds
        const card = await salmonCardFor(app, store, { subject: pageSubjectOf(inputs)!, akey: inputs.key?.akey ?? null }, on, on);
        const answers = new Set(all.flatMap((a) => a.salmon));
        if (card && answers.size === 1 && !answers.has("no_access")) differ("the Salmon card", card.headlineStatus, [...answers][0]);
        // (a tidal page keeps DFO's words on its card: the page itself says neither open nor closed)
        if (word !== null) differ("the Salmon card's closure of all fishing", (card?.finfish ?? []).length > 0, all.some((a) => a.byDfo));

        // (T2101) the part's row in the list of parts: the page's own word, and its Salmon card's. "Differs" is more than one answer, and no
        // word at all is a page that says neither, or open land nobody may enter
        // Nor is "Open" said where the page adds that it is closed to some anglers, on one side of the channel or in some part of it, or has an in-season notice
        const some = page.keep.caveats.some((c) => c.kind === "angler" || (c.kind === "partclosed" && c.hot) || (c.kind === "side" && c.items.some((x) => x.what.some((w) => w.t === "text" && /no fishing/i.test(w.s)))));
        const but = await partOpenBut(store, item, part.partIx, on);
        differ("closed to some anglers, on one side or in part", page.status === "open" && but.some, page.status === "open" && some);
        // (T2125) "Open today until noon": the row knows it wherever the whole page's rules say it
        differ("closed from noon", but.noon, closesAtNoon(inputs));
        if (page.status === "open" && some) t.notForAll++;
        const answersWith = (noticed: readonly number[]) => partAnswers(index, facts, sids, on, some, new Set(noticed), but.noon ? "today" : null);
        differ("the list of parts under an in-season notice", answersWith([sids[sids.length - 1]!]), []);
        const list = answersWith([]), barred = all.every((a) => a.gameFish === "no_access");
        differ("the list of parts, game fish", list[0]?.word, page.keep.strip && !((barred || some) && page.status === "open") ? (but.noon && page.status === "open" ? "Open today until noon" : page.keep.strip.line[0]!.text) : undefined);
        if (list.length && list[1]!.word !== "Differs") differ("the list of parts, salmon", list[1]!.word, page.status === "closed" ? "Closed" : card && salmonStripOf(card, null)?.word);
        if (list[1]?.word === SALMON_WORDS.tbd.status) t.tbd++;
        if (list.length) differ("the list of parts, more than one salmon answer", list[1]!.word === "Differs", page.status !== "closed" && answers.size > 1);
        if (list.length) t.listed++;

        // a fish opened from the page
        const fish = fishAnswers(book, page);
        t.fish += fish.asked;
        if (page.status === "closed") differ("a fish opened from the closed page", fish.answered, []);

        // the website's page
        differ("the website", (await appPage(store, salmon, item, part.partIx, buildDayOf(on))).status, page.status);
      }
      // the water's row in search. Game fish: closed when each page of the water with an answer is. Salmon: every colour the map paints its
      // stretches in, no more and no less, and no public access only where the whole water is so
      const sections = nav.sections.map((s) => s.sid), at = `${item} ${day.month}/${day.day} the search row`;
      if (!sections.length) continue;
      const both = waterAnswers(index, item, sections, facts, on);
      t.rows++;
      const rowShut = pages.length > 0 && pages.every((p) => p === "closed");
      if ((both.gameFish === "closed") !== rowShut) t.wrong.push(`${at}: ${both.gameFish}, its pages ${pages.join(", ")}`);
      const map = sections.map((s) => {
        const sp = salmonMap.labels.label(s), bank = banks.get(s), own = paintedIn(salmonMap, sp);
        const barred = paintedIn(rules, rules.labels.label(s)).includes("no_access") && !paintsShut(rules, sp);
        return barred ? ["no_access"] : [...own, ...(bank && own.length ? paintedIn(salmonMap, bank.slice(1)) : [])];
      }), inks = new Set(map.flat());
      const dots = inks.size === 1 && inks.has("no_access") && map.every((m) => m.length) ? ["no_access"] : SALMON_MAP_STATUSES.filter((s) => inks.has(s));
      if (both.salmon.join() !== dots.join()) t.wrong.push(`${at}: salmon ${both.salmon.join(", ")}, the map ${dots.join(", ")}`);
    }
  }
  return t;
}

/** An invented DFO file over a release: every stretch of every second water closed to all fishing Jun 1 to Aug 31. */
async function inventedOver(loader: ReleaseLoader): Promise<SalmonFacts> {
  const store = await openRegsStore(loader), shut = new Set<number>();
  let n = 0;
  for (const row of await (await store.core()).all("SELECT item_id FROM item ORDER BY ord")) {
    const ord = await store.itemOrd(String(row.item_id));
    if (ord !== null && n++ % 2 === 0) for (const s of (await store.navRows(ord)).sections) shut.add(s.sid);
  }
  return (await dfoClosing((sid) => shut.has(sid)).salmon())!;
}

/** The release's DFO file, where DFO has not set the salmon rules of any place: each verdict reads "To be determined" (T882). */
async function unsetOver(loader: ReleaseLoader): Promise<SalmonFacts> {
  const f = (await loader.salmon())!, P = f.payload;
  return { ...f, payload: { ...P, held: [], verdicts: P.verdicts.map(() => ({ s: "check", t: "To be determined" })), chains: P.chains.map((c) => ({ ...c, m: [0, 4] })) } } as unknown as SalmonFacts;
}

const SALMON_ONLY_CLOSED = "game fish open, salmon closed", BOTH_CLOSED = "game fish closed, salmon closed";

describe("(T1793) every place gives a water's two answers as core does", () => {
  it("the mini release, with its own DFO file", async () => {
    const loader = openMiniRelease(), t = await ask(loader, (await loader.salmon())!, (await loader.paint()).status, () => true);
    expect(t.wrong).toEqual([]);
    expect([t.parts > 0, t.listed > 0, t.fish > 0, t.rows > 0, t.seen.has(SALMON_ONLY_CLOSED), t.seen.has(BOTH_CLOSED)]).toEqual([true, true, true, true, true, true]);
  });

  it("the mini release, where DFO closes some waters to all fishing from June to August", async () => {
    const loader = openMiniRelease(), t = await ask(loader, await inventedOver(loader), (await loader.paint()).status, () => true);
    // the invented file knows nothing of the book, so its salmon is closed on every day; closures of all fishing were asked about
    expect(t.wrong).toEqual([]);
    expect([t.dfoShut > 0, t.fish > 0, t.seen.has(SALMON_ONLY_CLOSED), t.seen.has(BOTH_CLOSED)]).toEqual([true, true, true, true]);
  });

  it("(T882) the mini release, where DFO has set no salmon rules yet: the list of parts has the page's word", async () => {
    const loader = openMiniRelease(), t = await ask(loader, await unsetOver(loader), (await loader.paint()).status, () => true);
    expect(t.wrong.filter((w) => w.includes("the list of parts"))).toEqual([]);
    expect(t.tbd > 0).toBe(true);
  });

  const live = namedRelease();
  it.runIf(live)("a sample of the named release's waters", async () => {
    const loader = openReleaseDir(live!), t = await ask(loader, (await loader.salmon())!, (await loader.paint()).status, (n) => n % 200 === 7);
    expect(t.wrong).toEqual([]);
    expect(t.notForAll > 0).toBe(true);
    expect([...t.seen].sort()).toEqual([BOTH_CLOSED, SALMON_ONLY_CLOSED, "game fish open, salmon open"].sort());
  }, 120_000);
});
