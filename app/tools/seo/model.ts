/**
 * T192 — THE PAGE MODEL of one water, built ONLY from the release bundle (the regs store over the release's own files:
 * `water`, `regs-<region>`, `regs-sid`, `core`, `geo`) and the app's own presenter (`buildRegsPage` over `loadRegsInputs`).
 * Nothing here decides a regulation, an open/closed answer or a sentence: every word is a string the presenter produced
 * (decisions.md, "Stores, testers and privacy": the page and the app can never disagree). This file only SELECTS which presenter strings
 * a crawler-readable page carries and puts them in a stable order. `verify.ts` proves it.
 *
 * The angler is the adult resident, as the app defaults (the licence never changes open/closed).
 */
import { closedToAgeYear, closedSomeHoursInYear, closeForFinfish, closesByTheHour, closesUndrawnPart, finfishOfSections, namesAnAge, partClosedInYear, WEEKDAYS, type BannerVM, type Day, type Line, type RegsPage, type TreeNodeVM, type TroutVM, type Weekday } from "@app/core";
import type { ReleaseLoader } from "@app/data/release";
import { liveParts, loadRegsInputs, PAGE_ORDS_SQL, regionsOfKeys, regsPage, type RegsStore } from "@app/data/regs";

export interface BookRef { readonly printed: number; readonly pdf: number | null }
/** One sentence of the page: the presenter's words (no markup) and the synopsis pages it cites. */
export interface Item {
  readonly text: string; readonly book: readonly BookRef[]; readonly head?: true;
  /** names the build day ("Today, Oct 27"): shown, but not part of the rules' content hash */
  readonly dated?: true;
}
export interface Section { readonly title: string; readonly items: readonly Item[] }
export type Status = RegsPage["status"];
export interface PartModel {
  /** (T406 part 2) the strip's book year as closed/open runs (null: a day with no frame, or tidal), or null: no strip.
   *  Read by the region hubs' year bar; not in the water's content hash. */
  readonly year: readonly { readonly closed: boolean | null; readonly days: number }[] | null;
  /** (T672) the states the part's strip holds on SOME day of the book year, as the presenter's own legend lists them
   *  (`keep.strip.legend`: the strip bit and the release's label — "fly fishing only", "bait ban"); empty: no strip.
   *  Read by the topic hubs (topics.ts), so a hub lists a water by its year, not by the build day's sentences. */
  readonly marks: readonly { readonly bit: number; readonly label: string }[];
  /** (T1042) the strip's runs with their bits (bit 1 closed, 4/8 fly, 16 bait): what a mark "holds on every open day" is read from; null: no strip */
  readonly yearBits: readonly { readonly bits: number | null; readonly days: number }[] | null;
  readonly partIx: number; readonly label: string;
  /** (T1985) the book year's days a closure to an age speaks on, as runs from Jan 1 (Youth/Disabled Accompanied Waters); null: the part has none */
  readonly adultsClosed: readonly { readonly closed: boolean; readonly days: number }[] | null;
  /** (T1988) a closure holds on some of the part, where no map draws it ("Part of this lake is closed"), on any day of the year */
  readonly someClosed: boolean;
  /** (T2118) closed to all game fish at some hours of some day of the year (core `closedSomeHoursInYear`) */
  readonly hoursClosed: boolean;
  /** (T1988) who may open the closure that shuts the part, in its own words ("Closed unless opened by Parks Canada"); null: nobody may, or no closure */
  readonly opener: string | null;
  /** (T1811) the one local authority whose closure the page names on the build day; null: the synopsis's, several, or no closure */
  readonly closedBy: string | null;
  readonly status: Status;
  /** the presenter's strip words ("Open today", "Closed", ...) or its banner's headline */
  readonly today: string;
  readonly sections: readonly Section[];
  /** (T1705) the part's answer key, and the regions (1-8) that key is for: a region's lists and year bar read only the parts
   *  that lie in it. Not in the water's content hash. */
  readonly akey: number;
  readonly regions: readonly number[];
}
export type WaterStatus = Status | "mixed";
export interface Neighbour { readonly id: string; readonly name: string; readonly how: "flows-into" | "continues-as" | "continues-from" }
export interface WaterModel {
  readonly ord: number; readonly id: string; readonly name: string; readonly kind: string;
  readonly regions: readonly number[]; readonly region: number;
  /** (T304) the bundle region the app's landing on this page is focused on (`cift:region`): its first part's answer key's
   *  first region, as the app's `regionDb` picks it ("7a", not 7); null: no key with a region */
  readonly focus: string | null;
  readonly status: WaterStatus; readonly answer: string;
  readonly parts: readonly PartModel[];
  readonly neighbours: readonly Neighbour[];
  readonly mid: readonly [lon: number, lat: number] | null;
  readonly book: readonly BookRef[];
  /** (T1010) each part on the page: its middle ([lon, lat], the release's `part_geo`) and its key's regions 1-8 — what a region
   *  hub frames the map on (`regionBox`); a part with no middle in the release is not here */
  readonly at: readonly { readonly mid: readonly [lon: number, lat: number]; readonly regions: readonly number[] }[];
}

/** The day a page is built for: its Day, the weekday word and the calendar year the presenter wants. */
export interface BuildDay { readonly day: Day; readonly weekday: Weekday; readonly year: number; readonly iso: string }
export function buildDayOf(d: Date): BuildDay {
  const pad = (n: number) => String(n).padStart(2, "0");
  return { day: { month: d.getMonth() + 1, day: d.getDate() }, weekday: WEEKDAYS[(d.getDay() + 6) % 7]!, year: d.getFullYear(),
           iso: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` };
}

// ── the presenter's words, flattened ─────────────────────────────────────────────────────────────────────────────────
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** A Line as words: text and numbers as they read; the ⓘ, the in-app links and the book runs are not words (books are cited). */
function wordsOf(l: Line | null | undefined): string {
  return l ? squash(l.map((r) => (r.t === "text" || r.t === "num" ? r.s : "")).join("")) : "";
}
function booksOf(l: Line | null | undefined): BookRef[] {
  return (l ?? []).flatMap((r) => (r.t === "book" ? [{ printed: r.printed, pdf: r.pdf }] : []));
}
const item = (l: Line | string | null | undefined, extra: Line | null = null, head = false, dated = false): Item | null => {
  const text = typeof l === "string" ? squash(l) : wordsOf(l);
  if (!text) return null;
  return { text, book: [...booksOf(typeof l === "string" ? null : l), ...booksOf(extra)], ...(head ? { head: true as const } : {}),
           ...(dated ? { dated: true as const } : {}) };
};
const items = (xs: readonly (Item | null)[]): Item[] => xs.filter((x): x is Item => x !== null);

/** the tree's sentences, in draw order */
function treeItems(nodes: readonly TreeNodeVM[] | null): Item[] {
  const out: Item[] = [];
  for (const n of nodes ?? []) {
    if (n.t === "tier") {
      out.push(...items([item(n.line), item(n.relation), item(n.sub), n.origin ? item(n.origin.says, n.origin.book) : null]));
      out.push(...treeItems(n.children));
    } else if (n.t === "kind") {
      out.push(...items([item(n.says), item(n.size?.text), item(n.qualifiers), ...n.also.map((a) => item(a)), item(n.duty),
                         ...n.stamps.map((s) => item(s)), item(n.presence)]));
    } else out.push(...items([item(n.names)]));
  }
  return out;
}

function bannerItems(b: BannerVM | null): Item[] {
  if (!b) return [];
  return items([...b.big.map((t) => item(t)), ...b.paras.map((t) => item(t)),
                ...b.chain.map((c) => item(c.text, c.book)),
                b.reopen ? item(b.reopen.text) : null,
                ...(b.merged ? [item(b.merged.label), ...b.merged.items.map((i) => item(i.text, i.book))] : [])]);
}

/**
 * (T810 T) The trout table's words, in draw order, from N's view model (`troutOf`, with the build day as "today": the top line
 * says "Up to 5 today"): every string is the payload's; nothing is composed here. The in-app links are not words.
 */
export function troutWords(t: TroutVM): (Item | null)[] {
  const out: (Item | null)[] = [item(t.fold.name, null, true), item(t.top.lead), item(t.top.sub), item(t.top.second), item(t.top.date), item(t.card), item(t.fold.value), item(t.fold.date)];
  for (const b of t.boxes) {
    out.push(item(b.head), item(b.label), item(b.strip), item(b.tag), item(b.possession), item(b.date));
    for (const r of b.rows) {
      // (T907) the row's tributary tag, beside its name as the app draws it ("Duncan River’s tributaries")
      out.push(item(r.name), item(r.origin), item(r.label), item(r.tag), item(r.sub), ...r.lines.map((l) => item(l)), ...r.quiet.map((q) => item(q)),
               item(r.date), ...r.coming.map((c) => item(c)));
    }
    for (const y of b.bands) out.push(item(y.text), item(y.date));
    for (const y of b.inner) out.push(item(y.text), item(y.date));   // (trout 4) nested bands, after the outer ones as the app reads them
  }
  out.push(item(t.together?.text), item(t.year?.title), ...t.elsewhere.map((e) => item(e)));
  return out;
}

/** The sections of one part's page: what the Regulations page says on its Keep, Gear, Methods and Licence tabs. */
export function sectionsOf(page: Omit<RegsPage, "sheet">): Section[] {
  const k = page.keep, out: Section[] = [];
  const put = (title: string, xs: readonly (Item | null)[]) => { const it = items(xs); if (it.length) out.push({ title, items: it }); };
  // (T796, T1802) a section's note is its own words, with no items: it leads the page here as it does in the app
  put("Note", k.caveats.filter((c) => c.kind === "note").map((c) => item(c.title)));
  put(page.status === "closed" || page.status === "tidal" ? "Why it is closed" : "Closures", bannerItems(k.banner));
  if (k.inherited) put(k.inherited.label, k.inherited.lines.map((l) => item(l.says)));
  for (const c of k.caveats) {
    // (T208) a rule held on one area of the water reads "Outlet area only (see map 1): …", then the map's own line ("See map A ·") with its book page
    put(c.title, [item(c.calm), ...c.items.flatMap((i) => [item(i.area ? `${i.area.tag}:` : null), item(i.what, i.book), item(i.where), item(i.fish), ...(i.detail ?? []).map((d) => item(d)), item(i.area?.map)]),
                  ...(c.later ?? []).flatMap((i) => [item(i.area ? `${i.area.tag}:` : null), item(i.what, i.book), item(i.where), item(i.area?.map)])]);
  }
  // (T810 T) the table, when the page has one (a refusal draws none: it is reported, and its rows are drawn nowhere else)
  if (k.trout?.kind === "table") put("Trout and char", troutWords(k.trout));
  const keep: (Item | null)[] = [];
  for (const g of k.groups) {
    keep.push(item(g.title, null, true), item(g.scope), item(g.head.lead), item(g.head.words), item(g.head.whyHere),
              item(g.origin?.says ?? null, g.origin?.book ?? null), item(g.year?.says), ...treeItems(g.tree),
              ...g.notKept.flatMap((n) => [item(n.says), item(n.whose), item(n.presence), ...n.stamps.map((s) => item(s))]));
  }
  for (const p of k.plainRows) {
    keep.push(item(p.title, null, true), item(p.pill?.text), item(p.scope), item(p.sum), item(p.week?.says),
              ...(p.week?.parts ?? []).map((w) => item(`${w.days}: ${w.says}`, w.book)), ...(p.week?.notes ?? []).map((n) => item(n)),
              item(p.presence), item(p.names), item(p.release?.names));
  }
  put("What you can keep", keep);
  if (k.otherFish?.length) {
    // (T670 K2 / T672) a row's fish its number does not hold for ("Release every mountain whitefish.") go under the row,
    // as the app draws them: without the line the row reads "Whitefish · 15 a day" for a fish that must go back
    put("Other fish", [...k.otherFish.flatMap((o) => [item(`${[o.name, o.value, o.week, o.until].filter(Boolean).join(" · ")}${o.sizeHint ? ` ${o.sizeHint}` : ""}`),
                                                      // (T1873) its sizes under it, as the app draws them
                                                      ...(o.sizes ?? []).map((s) => item(s)),
                                                      ...o.back.map((b) => item(b.says)), ...o.stamps.map((s) => item(s))]),
                       ...k.otherFishKey.map((x) => item(x.says))]);
  }
  // (T670 K1) `says` is the whole sentence: the lead, then every `also` line (a water's own possession limits)
  // (T1563) the stamp lines under a trout row and under the Salmon head ("You need <stamp ›> only if …"): every one the page
  // carries, the Salmon one whatever the day (the app draws it on a day some salmon may be kept, core `salmonStampsFor`; the
  // sentence says its condition). A licence section: its words leave out the in-app link, so no topic hub quotes them (topics.ts)
  put("Licence stamps", [...(k.trout?.kind === "table" ? k.trout.boxes.flatMap((b) => b.rows.flatMap((r) => r.stamps.map((l) => item(l)))) : []),
                         ...(k.salmonStamps ?? []).map((l) => item(l))]);
  put("Possession", [k.possession ? item([k.possession.label, k.possession.value].filter(Boolean).join(": ")) : null, item(k.possession?.says)]);
  // (T1723) a town's dock or beach names the town: the app says it on the link, which is no word here ("… (City of Nelson)")
  if (k.whereNot) put(k.whereNot.heading, [item(k.whereNot.scope), ...k.whereNot.items.map((w) =>
    item(w.text.map((r) => (r.t === "web" ? { t: "text" as const, s: `(${r.s})` } : r))))]);
  // (T670 G1) the page's boats line ("No angling (from a boat)"), drawn under the header whatever the tab
  put("Boats", (page.boats ?? []).map((b) => item(b.text)));
  const g = page.gear;
  if (g) {
    put("Gear", [item(g.closed), ...g.closedMore.map((t) => item(t)), item(g.day, null, false, true), item(g.mode?.value),
                 ...(g.mode?.changes ?? []).map((c) => item(`${c.chip}: ${c.when} ${c.says}`)),
                 ...g.lines.flatMap((l) => [item(`${l.label}: ${l.values.join(", ")}`), ...l.changes.map((c) => item(`${c.chip}: ${c.when} ${c.says}`))]),
                 ...(g.bait ? [item(g.bait.label), ...g.bait.notes.map((n) => item(n)),
                               ...g.bait.list.flatMap((c) => [item(c.head), ...c.items.map((i) => item(i.notes.length ? `${i.name} (${i.notes.join(" ")})` : i.name))])] : [])]);
  }
  const m = page.methods;
  if (m) {
    put("Methods", [item(m.closed), ...(m.ways ? [item(m.ways.label), ...m.ways.list.flatMap((c) => [item(c.head), ...c.items.map((i) => item(i.name))])] : []),
                    ...(m.boats ? [item(m.boats.label), ...m.boats.items.map((b) => item(b))] : [])]);
  }
  const lic = page.licence;
  if (lic) {
    put("Licence", lic.blocks.flatMap((b): (Item | null)[] => {
      switch (b.cls) {
        // (T1837) why a carried class may not apply here, which the app shows behind a fold (T973)
        case "classbox": return [item(b.head), item(b.body), item(b.why)];
        case "classbox youth": return [item(b.head), item(b.body)];
        case "flag": case "muted": return [item(b.text)];
        case "scopenote": return [item(b.text)];
        case "paper": return [item(`${b.lead} ${b.strong} ${b.tail}`)];
        // (T670 G7, RULINGS Li13, T672) a classified water's p.7 licence terms, in the book's words, under what you need
        case "needs": return [...b.items, ...(b.onlyIf?.items ?? [])].flatMap((i) => [item(i.why), ...i.book.map((t) => item(t))]);
        default: return [];
      }
    }));
  }
  return out;
}

const TODAY_WORDS: Record<Status, string> = {
  open: "Open to fishing today, with limits.",
  closed: "Closed to fishing today.",
  tidal: "Tidal water: the tidal rules apply.",
  outside: "Outside British Columbia.",
  unknown: "I could not tell whether this water is open today. Check the synopsis.",
};

/** (T406 part 2) The strip's year runs folded to closed / open (bit 1 = closed; null stays null); null: no strip. */
function yearOf(page: RegsPage): PartModel["year"] {
  const s = page.keep.strip;
  if (!s) return null;
  const out: { closed: boolean | null; days: number }[] = [];
  for (const r of s.runs) {
    const closed = r.bits === null ? null : (r.bits & 1) === 1, l = out[out.length - 1];
    if (l && l.closed === closed) l.days += r.days; else out.push({ closed, days: r.days });
  }
  return out;
}

/** One part's model on `day`: what its page says (the part's key and its regions come from the store, `waterModel`). */
export function partModel(page: RegsPage): Omit<PartModel, "akey" | "regions" | "adultsClosed" | "someClosed" | "hoursClosed"> {
  const { sheet: _sheet, ...bare } = page;
  const strip = page.keep.strip?.line.filter((l) => l.kind !== "later").map((l) => l.text).join(" ") ?? "";
  const banner = page.keep.banner;
  const by = new Set((banner?.chain ?? []).map((c) => c.by ?? null));
  const opener = new Set((banner?.chain ?? []).map((c) => c.unless ?? null));
  return {
    opener: opener.size === 1 ? [...opener][0]! : null, closedBy: by.size === 1 ? [...by][0]! : null,
    partIx: page.target.kind === "part" ? page.target.partIx : 0, label: page.header.place?.aria ?? page.header.place?.full ?? page.header.name,
    status: page.status, today: (banner?.dfo ? `${banner.big[0]}. ${banner.paras.join(" ")}` : banner?.big[0] ?? banner?.paras[0]) ?? (strip || TODAY_WORDS[page.status]),
    sections: sectionsOf(bare), year: yearOf(page), yearBits: page.keep.strip?.runs.map((r) => ({ bits: r.bits, days: r.days })) ?? null,
    marks: (page.keep.strip?.legend ?? []).map((l) => ({ bit: l.bit, label: l.label })),
  };
}

/** The water's verdict: the parts' agreement, else "mixed". */
export function rollup(parts: readonly PartModel[]): { status: WaterStatus; answer: string } {
  const set = new Set(parts.map((p) => p.status));
  if (set.size === 1) {
    const s = parts[0]!.status;
    const closedWhy = s === "closed" ? parts[0]!.sections.find((x) => x.title === "Why it is closed")?.items[0]?.text : undefined;
    return { status: s, answer: closedWhy ? `${TODAY_WORDS[s]} ${closedWhy}` : TODAY_WORDS[s] };
  }
  return { status: "mixed", answer: "Open in some parts and closed or different in others today: see each part below." };
}

/** Every water with a page: shown, in B.C., at least one part with a rule set (a key). Ordered by item ord. */
export async function listWaterOrds(store: RegsStore): Promise<number[]> {
  const w = await store.water();
  const rows = await w.all(PAGE_ORDS_SQL);
  return rows.map((r) => Number(r.ord));
}

/**
 * (T490) WHAT AN ANGLER MUST DO on the water, without our words — never a rule's `label`, its `verbatim`, its `parts` words,
 * its provenance notes or the display text, so a wording-only release moves no water here. /changes lists the waters whose
 * rules moved; the page hash still moves lastmod.
 *
 * (T529) WHAT APPLIES WHERE, however the water is cut: each distinct rule content (the key's flags and every rule bound
 * to it: ids and bound values) with the stretches it covers, as metres along the stream (`partLines`: stream key, [m0, m1)),
 * merged where they touch. Never a part index, a rule-set group, a part's name or its end tokens: T517 re-cut every river
 * into one part per connected run and named parts from their ends, and a key on those listed ~every water as "changed"
 * (/changes 180 KB). A re-cut or renamed part with the same rules moves nothing; a rule changed on one stretch, or a rule's
 * stretch moved, does. A keyed part with no stream line (a lake, a one-part water) counts as its rule content alone.
 *
 * (T2159) A RULE FOR ALL OF B.C. (`everywhereRules`) counts here by its name and where it applies, never by its content: that is
 * compared once, for the province, and /changes says it once. Five words added to one listed 19,798 of 19,834 waters.
 */
export async function rulesKey(store: RegsStore, ord: number): Promise<string> {
  const [parts, rules, lines, everywhere] = await Promise.all([store.parts(ord), store.rules(), store.partLines(ord), everywhereRules(store)]);
  const spansOf = new Map<number, (readonly [number, number, number])[]>();
  for (const l of lines ?? []) spansOf.set(l.partIx, [...(spansOf.get(l.partIx) ?? []), [l.blk, l.m0, l.m1] as const]);
  const where = new Map<string, { spans: (readonly [number, number, number])[]; lineless: boolean }>();
  for (const p of parts) {
    if (p.akey === null || p.facts === null) continue;
    const k = await store.akey(p.akey), set = await store.ruleset(k.ruleset);
    const bound = (rix: number) => {
      const r = rules.get(rix);
      if (!r) throw new Error(`seo: ruleset ${k.ruleset} names rule ${rix}, which the release does not have`);
      return everywhere.has(ruleName(r)) ? [r.export.entry_id, r.export.rule_id, "all of B.C."] : ruleContent(r);
    };
    const ids = (xs: readonly number[]) => xs.map(bound).sort((a, b) => `${a[0]}|${a[1]}`.localeCompare(`${b[0]}|${b[1]}`));
    const what = canon([k.kind, k.tidal, k.steelhead, k.steelheadWater, k.steelheadRules, ids(set.reach), ids(set.trib)]);
    const at = where.get(what) ?? { spans: [], lineless: false };
    const own = spansOf.get(p.partIx);
    if (own?.length) at.spans.push(...own); else at.lineless = true;
    where.set(what, at);
  }
  return canon([...where].map(([what, at]) => [what, mergeSpans(at.spans), at.lineless]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
}

type Rule = Awaited<ReturnType<RegsStore["rules"]>> extends ReadonlyMap<number, infer R> ? R : never;
const ruleName = (r: Rule): string => `${r.export.entry_id}|${r.export.rule_id}`;
/** what one rule makes an angler do, without our words for it */
function ruleContent(r: Rule): unknown[] {
  const e = r.export;
  return [e.entry_id, e.rule_id, e.type, e.family, withoutExtentWords(e.fields as Record<string, unknown>), e.dimension ?? null, e.binds ?? null,
    e.not_yet_mapped ?? null, e.prov.rank, e.prov.region ?? null];
}

/** One rule for all of B.C.: its content (compared), the app's own sentence for it and its Synopsis page (said on /changes). */
export interface EverywhereRule { readonly key: string; readonly says: string; readonly page: number | null }
const everywhereOf = new WeakMap<RegsStore, Promise<ReadonlyMap<string, EverywhereRule>>>();

/**
 * (T2159) THE RULES FOR ALL OF B.C., by name: a provincial rule (`zp:`) whose only extent is every region, with nothing that
 * narrows it (one for streams, for some regions or for some waters is none), and that the release holds once. Anything else is
 * compared on every water it applies to.
 */
export function everywhereRules(store: RegsStore): Promise<ReadonlyMap<string, EverywhereRule>> {
  let got = everywhereOf.get(store);
  if (!got) everywhereOf.set(store, got = (async () => {
    const out = new Map<string, EverywhereRule>(), seen = new Set<string>(), twice = new Set<string>();
    for (const r of (await store.rules()).values()) {
      const name = ruleName(r);
      if (seen.has(name)) twice.add(name);   // whatever the other one's extent: `rulesKey` looks a rule up by its name
      seen.add(name);
      const x = (r.export.fields as { extents?: unknown }).extents;
      if (!r.export.entry_id.startsWith("zp:") || canon(x) !== '[{"area_kind":"region","op":"within"}]') continue;
      const f = r.facts as { plain?: string | null; title?: string | null; book?: readonly (readonly number[])[] | null };
      out.set(name, { key: canon(ruleContent(r)), says: f.plain || f.title || r.export.label, page: f.book?.[0]?.[0] ?? null });
    }
    for (const name of twice) out.delete(name);
    return out;
  })());
  return got;
}

/**
 * (T1606) A rule's fields without `extent_text`, our words for where it applies, when its `extents` say the place: one edit to
 * the province-wide sturgeon rule's words listed 19,774 waters as changed. The words stay where they alone say the place: a
 * standing rule ("within 23 m downstream of any fishway") is bound to a whole region or lake, a rule on a `whole` water may be
 * about a spot on it ("the fenced area surrounding the aerator"), and a rule may have no extents.
 */
function withoutExtentWords(f: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  const extents = Array.isArray(f.extents) ? (f.extents as { op?: unknown }[]) : [];
  if (f.standing || !extents.length || extents.some((x) => x.op === "whole")) return f;
  const { extent_text: _words, ...rest } = f;
  return rest;
}

/** (T529) stretches on one stream key that touch or overlap are one: [[blk, m0, m1]], sorted */
export function mergeSpans(spans: readonly (readonly [number, number, number])[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [blk, m0, m1] of [...spans].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])) {
    const last = out[out.length - 1];
    if (last && last[0] === blk && m0 <= last[2]) last[2] = Math.max(last[2], m1);
    else out.push([blk, m0, m1]);
  }
  return out;
}
/** JSON with every object's keys sorted: a release that writes the same fields in another order is no change */
const canon = (v: unknown): string => Array.isArray(v) ? `[${v.map(canon).join(",")}]`
  : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`).join(",")}}`
  : JSON.stringify(v ?? null);

const regionsOf = regionsOfKeys;

/** (T304) The region the app reads a water's page from: the first of the first keyed part's regions (`regionDb`'s order). */
async function focusOf(store: RegsStore, akeys: readonly number[]): Promise<string | null> {
  const w = await store.water();
  for (const a of akeys) {
    const r = await w.get("SELECT region FROM akey_region WHERE akey = ? ORDER BY region LIMIT 1", a);
    if (r) return String(r.region);
  }
  return null;
}

/** where a page's DFO finfish closures are read: the release's salmon; null: a release (the regs fixture) that ships none */
export type SalmonOf = Pick<ReleaseLoader, "salmon" | "regionsOf"> | null;

/**
 * The app's page for one part on `on` (the angler defaults as the app's do). (T1780, owner 2026-12-22: marked a bug) WITH DFO'S
 * FINFISH CLOSURES IN IT, by the app's own step (`closeForFinfish`): the page's year was the book's alone, so the text for search
 * engines said "Open Jul 1–Nov 30" of a river that DFO closes to all fishing until Aug 31, and the region's year bar counted it open.
 */
export async function appPage(store: RegsStore, salmon: SalmonOf, itemId: string, partIx: number, on: BuildDay): Promise<RegsPage> {
  // (T810 T, S) the crawler draws the trout table as the app does: wherever the cell names one (one trout path)
  const page = await regsPage(store, itemId, partIx, on);
  if (!salmon) return page;
  const ord = await store.itemOrd(itemId);
  if (ord === null) throw new Error(`seo: ${itemId} is not a water of the release`);
  const akey = (await store.parts(ord)).find((p) => p.partIx === partIx)?.akey ?? null;
  const facts = await salmon.salmon(akey === null ? undefined : await salmon.regionsOf(akey));
  if (!facts) return page;
  const sids = (await store.navRows(ord)).sections.filter((s) => s.partIx === partIx).map((s) => s.sid);
  const { finfish, finfishYear } = finfishOfSections(facts, sids, new Date(on.year, on.day.month - 1, on.day.day, 12));
  return closeForFinfish(page, finfish, finfishYear);
}

/** What the page's own warnings say of the whole year: (T1985) the days the part is closed to anglers 16 and over (core `closedToAgeYear`; null:
 *  none), and (T1988) whether some of it is closed where no map draws it (`partClosedInYear`), and (T2118) at some hours. */
async function warningsOf(store: RegsStore, itemId: string, partIx: number, akey: number, on: BuildDay): Promise<Pick<PartModel, "adultsClosed" | "someClosed" | "hoursClosed">> {
  const rules = await store.rules(), set = await store.ruleset((await store.akey(akey)).ruleset);
  const of = [...set.reach, ...set.trib].flatMap((rix) => rules.get(rix) ?? []);
  const age = of.some((r) => namesAnAge(r.export.fields.closed_to)), some = of.some(closesUndrawnPart), hours = of.some(closesByTheHour);
  if (!age && !some && !hours) return { adultsClosed: null, someClosed: false, hoursClosed: false };   // nearly every water: no year to read
  const inp = await loadRegsInputs(store, { kind: "part", item: itemId, partIx }, on.day, on.weekday, on.year);
  return { adultsClosed: age ? closedToAgeYear(inp) : null, someClosed: some && partClosedInYear(inp), hoursClosed: hours && closedSomeHoursInYear(inp) };
}

/** The water at `ord`, as of `on`; null when it has no page (every part outside B.C. or without rules). */
export async function waterModel(store: RegsStore, salmon: SalmonOf, ord: number, on: BuildDay): Promise<WaterModel | null> {
  const [it, parts, nav] = await Promise.all([store.item(ord), store.parts(ord), store.navRows(ord)]);
  const live = liveParts(parts);
  if (!live.length) return null;
  const regions = await regionsOf(store, live.map((p) => p.akey!));
  const focus = await focusOf(store, live.map((p) => p.akey!));
  const models: PartModel[] = [], at: { mid: readonly [number, number]; regions: number[] }[] = [];
  for (const p of live) {
    const page = await appPage(store, salmon, it.id, p.partIx, on);
    if (page.status === "outside") continue;
    const own = await regionsOf(store, [p.akey!]);
    models.push({ ...partModel(page), akey: p.akey!, regions: own, ...await warningsOf(store, it.id, p.partIx, p.akey!, on) });
    const g = nav.geo.find((x) => x.partIx === p.partIx);
    if (g) at.push({ mid: [g.mid[0], g.mid[1]], regions: own });
  }
  if (!models.length) return null;
  const r = rollup(models);
  const neighbours: Neighbour[] = [];
  const add = (x: { item: string | null; name: string | null } | null, how: Neighbour["how"]) => { if (x?.item && x.name) neighbours.push({ id: x.item, name: x.name, how }); };
  add(nav.exit, "flows-into"); add(nav.continuesAs, "continues-as"); add(nav.continuesFrom, "continues-from");
  const book = new Map<string, BookRef>();
  for (const m of models) for (const s of m.sections) for (const i of s.items) for (const b of i.book) book.set(`${b.printed}`, b);
  // (T278) never a tidal piece's middle (owner T166: no parts on tidal water)
  const first = nav.geo.find((g) => !parts[g.partIx]?.tidal)?.mid ?? null;
  return {
    ord, id: it.id, name: it.name, kind: it.kind, regions, region: regions[0] ?? 0, focus, status: r.status, answer: r.answer, parts: models,
    neighbours, mid: first ? [first[0], first[1]] : null, book: [...book.values()].sort((a, b) => a.printed - b.printed), at,
  };
}

/** [west, south, east, north] in degrees */
export type Box = readonly [w: number, s: number, e: number, n: number];
/**
 * (T1010) THE BOX A REGION'S PAGES OPEN THE MAP ON: around the middles of its waters' parts held by that region (`WaterModel.at`),
 * read from the release — never a table of region boxes typed into the app or the site. Null: no part there has a middle.
 */
export function regionBox(models: readonly WaterModel[], region: number): Box | null {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const m of models) for (const a of m.at) {
    if (!a.regions.includes(region)) continue;
    w = Math.min(w, a.mid[0]); e = Math.max(e, a.mid[0]); s = Math.min(s, a.mid[1]); n = Math.max(n, a.mid[1]);
  }
  return w <= e && s <= n ? [w, s, e, n] : null;
}

/** The nearest settlement (city, town, village, hamlet, locality) to each water, by the bundle's own `item_near`; empty where the release has none. */
export async function nearestTowns(store: RegsStore): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  try {
    const core = await store.core();
    const rows = await core.all("SELECT c.item_id AS id, p.name AS town FROM item_near n JOIN item c ON c.ord = n.ord JOIN place p ON p.place_id = n.place_id " +
      "WHERE p.name IS NOT NULL AND p.kind IN ('city','town','village','hamlet','locality') ORDER BY c.item_id, n.ckm, p.place_id");
    for (const r of rows) if (!out.has(String(r.id))) out.set(String(r.id), String(r.town));
  } catch { /* a release without item_near has no towns */ }
  return out;
}

/**
 * (T1011) A FORMER NAME, as the release keeps it: a core `alias` row "Chilko Lake (formerly)" (or "Puntzi Lake(formerly)")
 * on a water renamed since (Tŝilhqox Biny). Null: the alias is not a former name. The name is kept as sourced, the word
 * "(formerly)" taken off.
 */
export function formerName(alias: string): string | null {
  const m = /^(.*\S)\s*\(\s*formerly\s*\)\s*$/i.exec(alias);
  return m ? m[1]!.replace(/\s+/g, " ") : null;
}

/** (T1011) Each renamed water's former names (`formerName` over core's `alias`), in the release's order; empty where none. */
export async function formerNames(store: RegsStore): Promise<Map<string, string[]>> {
  const core = await store.core(), out = new Map<string, string[]>();
  for (const r of await core.all("SELECT item_id, alias FROM alias ORDER BY rowid")) {
    const name = formerName(String(r.alias));
    if (!name) continue;
    const id = String(r.item_id), was = out.get(id) ?? [];
    if (!was.includes(name)) out.set(id, [...was, name]);
  }
  return out;
}

/** Each water's management unit(s) ("3-12", "7a-4"): the `@<unit>` of the book entries it carries (water.item.entries -> water.entry.id). */
export async function managementUnits(store: RegsStore): Promise<Map<string, string[]>> {
  const w = await store.water();
  const unit = new Map<number, string>();
  for (const r of await w.all("SELECT e, id FROM entry")) { const u = /@([0-9]+[A-Za-z]?-[0-9]+)$/.exec(String(r.id))?.[1]; if (u) unit.set(Number(r.e), u); }
  const out = new Map<string, string[]>();
  for (const r of await w.all("SELECT s.text AS id, i.entries AS entries FROM item i JOIN str s ON s.id = i.item_id")) {
    let es: unknown = [];
    try { es = JSON.parse(String(r.entries)); } catch { /* none */ }
    const us = [...new Set((Array.isArray(es) ? es : []).map((e) => unit.get(Number(e))).filter((u): u is string => !!u))];
    if (us.length) out.set(String(r.id), us);
  }
  return out;
}
