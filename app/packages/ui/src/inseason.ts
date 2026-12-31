/**
 * (T230) THE PROVINCIAL IN-SEASON CHANGES, as hooks: the feed + links read once per poll (`useInSeason`, the Shell's),
 * handed down by `InSeasonContext`; WHERE each lands on a page (`useInSeasonCovers`, T520: core's one `inSeasonCover`
 * over the water's section lines — the banners, the KeepTab line and the water map's highlight all read it); the
 * banners on one Regulations page (`useInSeasonBanners`, with T694's "New"/"Updated" marks); the device's history of
 * notices, the bell's inbox (`useInSeasonInbox`, T700: it opens by itself once for a notice not on the map yet, and the
 * bell opens it). Every word is core's (`inSeasonBanner`, `inboxVM`, `INSEASON_WORDS`, `INBOX_WORDS`).
 *
 * Informational only: nothing here touches an answer, a status or the map's colours.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { INBOX_WORDS, INSEASON_FAILURES, INSEASON_WORDS, inSeasonAbsentWaters, inSeasonBanner, inSeasonOtherDay, inSeasonCover, inSeasonOnTributaries, inSeasonTributariesOf, reportFailure, isoDayOf, joinInSeason,
         inboxDetail, inboxEventKind, inboxMark, inboxMerge, inboxObserve, inboxPrompted, inboxRead, inboxReadAll, inboxTarget, inboxText, inboxUnread, inboxUnreadIds,
         inboxVM, inboxWantsOpen, inSeasonUnplaced, parseInbox,
         type InboxArrival, type InboxDetailVM, type InboxState, type InboxVM,
         type InSeasonBannerVM, type InSeasonChange, type InSeasonCover, type InSeasonSection,
         bcNow } from "@app/core";
import { INSEASON_RETRY_MS, downstreamWaters, type InSeasonData, type InSeasonSource, type SectionId, type WaterSource } from "@app/data";
import { outsideBc, type RegsStore } from "@app/data/regs";
import { openLineReads, type LineReads } from "@app/data/regs/place";
import type { ReleaseLoader } from "@app/data/release";
import { useAsync, usePoll } from "./async";

const ids = new WeakMap<object, number>();
let nextId = 0;
const idOf = (o: object): number => { let i = ids.get(o); if (i === undefined) ids.set(o, i = ++nextId); return i; };

/** How often the feed is asked again while the app is open (the source's own cache decides whether it fetches). */
export const INSEASON_POLL_MS = 60 * 60_000;

export interface InSeasonNow {
  readonly matched: readonly InSeasonChange[];
  readonly unmatched: readonly InSeasonChange[];
  /** (T983) the rows on the page whose end has passed (`joinInSeason`): the inbox counts them as met */
  readonly ended: readonly string[];
  /** the feed + links read (null: none yet, or none captured) — the day's join is per page (`useInSeasonBanners`) */
  readonly data: InSeasonData | null;
  /** this device's data release (T693: which matched waters it holds is asked per release) */
  readonly release: string | null;
  /** (T700) why the newest feed could not be read (the source's `failure()`, also reported), or null */
  readonly failure?: string | null;
  /** (T548 L5) that failure was the feed's ROWS (more than half unreadable): how many of how many, for the inbox line */
  readonly failureRows?: { readonly unread: number; readonly of: number } | null;
  /** (T1049 review) the feed's first answer is not in yet (a cold start's fetch on its way): a page's notices may still
   *  come; false once it answered (with notices, none, its capture or a failure). Absent: not asked (no source). */
  readonly pending?: boolean;
}

const NONE: InSeasonNow = { matched: [], unmatched: [], ended: [], data: null, release: null };
export const InSeasonContext = createContext<InSeasonNow>(NONE);

/** (T693) Whether this device's release holds a water, by its item id (the release's `core.item`, `itemOrd`). */
export type HoldsWater = (item: string) => Promise<boolean>;

/**
 * The feed + links, joined for TODAY (the notice's day). A page joins again for its own day.
 *
 * (T693, owner 2026-11-12 "Fix gap 1 only") `holds`: the links may name a water this release does not have (a newer
 * links file, T673), and that notice would sit on no page and in no bell. Each matched water is asked once per release;
 * a notice whose every water is absent falls into the bell like an unmatched one, and is REPORTED once. No `holds` (no
 * release open): nothing to ask. A failed ask is reported and the notices stay matched — never dropped.
 */
export function useInSeason(source: InSeasonSource | null | undefined, epoch = 0,
                            release: string | null = null, holds: HoldsWater | null = null): InSeasonNow {
  const tick = usePoll(INSEASON_POLL_MS, !!source);
  const [data, setData] = useState<InSeasonData | null>(null);
  // (T1658) changes with no links: asked again soon (the source's own wait decides whether it fetches), not in an hour
  // (T1960) and with none at all once the first ask ended. (T1049 review) `answered`: the first answer of this source is in (a later
  // re-ask never makes the page "coming" again)
  const [answered, setAnswered] = useState(false);
  const soon = usePoll(INSEASON_RETRY_MS, !!source && (inSeasonUnplaced(data) || (answered && !data)));
  const [failure, setFailure] = useState<string | null>(null);
  const [failureRows, setFailureRows] = useState<InSeasonNow["failureRows"]>(null);
  // (T520) the device's release changed (a data update applied): the links are asked again (T673: the same file is
  // read on any release, but which waters it holds and their section lines are the new release's)
  const heldRelease = useRef(release);
  useEffect(() => {
    let live = true;
    if (heldRelease.current !== release) { heldRelease.current = release; source?.refresh?.(); }
    // (T1960) the copy saved on this device stands at once: on a weak line the answer takes 30 s, and a closed creek read "Open"
    // meanwhile. The newest replaces it when it comes; `pending` still says that it may
    const kept = source?.saved?.() ?? null;
    if (kept) setData((d) => d ?? kept);
    // (T368) a failure is reported (shown by the update service's own check of this feed, the sync badge); the last
    // read stays — offline is not a failure here (the source answers its capture)
    if (source) void source.latest().then((d) => {
      if (!live) return;
      if (d) setData(d);
      setFailure(source.failure?.() ?? null);
      setFailureRows(source.failureRows?.() ?? null);
      setAnswered(true);
    }, (e: unknown) => { if (live) setAnswered(true); reportFailure(e); });
    return () => { live = false; };
    // (T231) `epoch`: bumped when the update service sees the feed move (the source was told to forget it)
  }, [source, tick, soon, epoch, release]);
  const today = isoDayOf(bcNow());
  const base = useMemo(() => (data ? joinInSeason(data.feed, data.links, today) : null), [data, today]);
  const waters = useMemo(() => [...new Set((base?.matched ?? []).flatMap((c) => Object.keys(c.waters ?? {})))].sort(), [base]);
  const key = `inseason-holds:${release ?? ""}:${waters.join(",")}`;
  const asked = useAsync(async () => {
    const gone = new Set<string>();
    // a failed ask is reported by `useAsync` (once), in this sentence; the notices stay matched meanwhile
    try { for (const w of waters) if (!(await holds!(w))) gone.add(w); }
    catch (e) { throw new Error(INSEASON_FAILURES.noHolds(e instanceof Error ? e.message : String(e))); }
    return gone;
  }, key, !!holds && waters.length > 0);
  const absent = asked.state === "ready" && asked.value.size ? asked.value : null;
  const pending = !!source && !answered;
  const out = useMemo(() => (data && base
    ? { ...(absent ? joinInSeason(data.feed, data.links, today, absent) : base), data, release, failure, failureRows, pending }
    : failure ? { ...NONE, failure, failureRows, pending } : source ? { ...NONE, pending } : NONE),
    [data, base, absent, today, release, failure, failureRows, pending, source]);
  useEffect(() => {
    if (!absent) return;
    for (const c of base?.matched ?? []) {
      const items = inSeasonAbsentWaters(c, absent);
      const k = `absent|${c.id}|${items.join(",")}|${release}`;
      if (!items.length || TOLD.has(k)) continue;
      TOLD.add(k);
      reportFailure(new Error(INSEASON_FAILURES.absentWaters(c.id, items)));
    }
  }, [base, absent, release]);
  return out;
}

interface CreekWater { readonly item: string; readonly name: string; readonly ord: number; readonly into: number; readonly pastLake: boolean }
export interface InSeasonPage {
  readonly item: string;
  /** (T1767) the page's water by name (`inSeasonRiver`); absent: not known. An unnamed creek's page (`creek`) needs none */
  readonly name?: string;
  readonly ord: number;
  /** (T517) the page's parts: every piece of the map entry holding the page's part (a live-joined entry is several),
   *  so its coverage is the entry's; null: the whole water's page */
  readonly pieces: readonly number[] | null;
  /** (T1782) the page is an unnamed creek's, and `item` the first named water it runs into (`useCreekInSeasonPage`): the creek's
   *  own regions, and every named water below it down to its river (lakes, then the stream), each with the section the creek meets */
  readonly creek?: { readonly regions: readonly string[]; readonly into: readonly CreekWater[] };
}

/**
 * (T517) THE IN-SEASON PAGE OF A REGULATIONS PAGE: its water and the pieces of the map entry holding its part (`entries`,
 * `useMapEntries`: every piece of a live-joined entry), so the banner covers what the map lights. Its own part alone —
 * a documented rule — before the map's group is read (the entry it is before a salmon reading joins any), and for a
 * part no entry holds (a tidal piece: never listed on the map). Null: no named water on the page.
 */
export function useInSeasonPage(item: { readonly id: string; readonly ord: number; readonly name?: string } | null, partIx: number | null,
                                entries: { readonly pieces: ReadonlyMap<number, readonly number[]> } | null): InSeasonPage | null {
  const pieces = partIx === null ? null : entries?.pieces.get(partIx) ?? [partIx];
  const key = pieces ? pieces.join(",") : "";
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the page's identity: its water and its pieces
  return useMemo(() => (item && pieces ? { item: item.id, ord: item.ord, pieces, ...(item.name ? { name: item.name } : {}) } : null),
                 [item?.id, item?.ord, item?.name, key]);
}

/**
 * (T1782, owner 2026-12-22: marked a bug) THE IN-SEASON PAGE OF AN UNNAMED CREEK: the links name waters by id and a creek with no
 * name has none, so "No fishing …, including tributaries" was missing on the creeks it closes. Its page is read as the
 * named waters it runs into (`downstreamWaters`: past a named lake to the river it drains to), where it meets them. Null: a
 * named water's page, a lake or wetland (RULINGS T1: tributaries are streams), outside B.C., or no named water below it.
 */
export function useCreekInSeasonPage(store: Pick<RegsStore, "itemOrd" | "sectionPlace" | "place"> | null,
                                     source: Pick<WaterSource, "traceToGauge" | "waterFor">,
                                     section: number | null, kind: string | null): InSeasonPage | null {
  const asks = !!store && section !== null && kind === "stream";
  const read = useAsync<{ readonly section: number; readonly page: InSeasonPage | null }>(async () => {
    const [down, at] = await Promise.all([downstreamWaters(source, section as SectionId), store!.sectionPlace(section!)]);
    if (!down.length || at === null) return { section: section!, page: null };
    const [ords, place] = await Promise.all([Promise.all(down.map((w) => store!.itemOrd(w.item))), store!.place(at)]);
    const waters = down.flatMap((w, i) => (ords[i] == null ? [] : [{ item: w.item, name: w.name, ord: ords[i]!, into: w.section, pastLake: i > 0 }]));
    if (!waters.length) return { section: section!, page: null };
    return { section: section!, page: { item: waters[0]!.item, ord: waters[0]!.ord, pieces: null, creek: { regions: place.regions.map(String), into: waters } } };
  }, `inseason-creek:${store ? idOf(store) : ""}:${asks ? section : ""}`, asks);
  // `useAsync` keeps the last key's answer while the next loads: another creek's river is never this one's
  return asks && read.state === "ready" && read.value.section === section ? read.value.page : null;
}

/** One change on one page, and where on it (`inSeasonCover`). */
export interface InSeasonOnPage { readonly change: InSeasonChange; readonly cover: InSeasonCover }

/** (T1782) a water a page reads its notices on; `into`: only the section an unnamed creek meets */
interface PageWater { readonly item: string; readonly ord: number; readonly into?: number }
const WHOLE_PAGE: InSeasonCover = Object.freeze({ sections: null, where: null, failure: null, whereFailure: null });

/** a water's section lines, asked for by water (`linesKey`): `useAsync` keeps the previous key's value while the next loads,
 *  so an answer for another water is never placed (Fraser's lines read as Pitt's) */
type WaterLines = { readonly water: readonly InSeasonSection[];
                    readonly partOf: ReadonlyMap<number, number> };

async function waterLines(store: Pick<RegsStore, "navRows">, lines: Pick<LineReads, "hasLines" | "sectionLine">,
                          ord: number): Promise<WaterLines> {
  if (!(await lines.hasLines())) throw new Error("in-season: this release has no lines file");
  const nav = await store.navRows(ord);
  const water = await Promise.all(nav.sections.map(async (s) => {
    const l = await lines.sectionLine(s.sid);
    return { sid: s.sid, line: l ? { blk: l.blk, from: l.from, to: l.to } : null };
  }));
  return { water, partOf: new Map(nav.sections.map((s) => [s.sid, s.partIx] as const)) };
}

/**
 * (T1698) THE PARTS OF `item` THAT NOTICE `c` COVERS, so a notice pressed in the bell opens a page that has it (`openWater.ts`
 * `covered`). Placed by the pages' own rule (`inSeasonCover`). Null: all of them, or it could not be placed (each page then
 * shows it, and reports why). (T1768) A tidal piece is no listed part: it is named only when the notice covers nothing else.
 */
export async function noticeParts(store: Pick<RegsStore, "navRows" | "itemOrd" | "parts">, lines: Pick<LineReads, "hasLines" | "sectionLine">,
                                  c: InSeasonChange | undefined, item: string): Promise<readonly number[] | null> {
  if (!c?.waters?.[item] || c.waters[item]!.all) return null;
  const ord = await store.itemOrd(item);
  if (ord === null) return null;
  const w = await waterLines(store, lines, ord);
  const on = inSeasonCover(c, item, w.water, null, null)?.sections ?? null;
  if (on === null) return null;
  // (T1922) a piece outside B.C. is no part to open
  const held = await store.parts(ord);
  const out = new Set(held.filter(outsideBc).map((p) => p.partIx)), tidal = new Set(held.filter((p) => p.tidal).map((p) => p.partIx));
  const here = (ixs: Iterable<number>) => [...new Set(ixs)].filter((ix) => !out.has(ix)).sort((a, b) => a - b);
  const parts = here(on.map((sid) => w.partOf.get(sid)!));
  if (parts.length === here(w.partOf.values()).length) return null;
  const listed = parts.filter((ix) => !tidal.has(ix));
  return listed.length ? listed : parts;
}

/** (no silent fallbacks) what was reported, once per app run: a change shown whole because it could not be placed. */
const TOLD = new Set<string>();

/**
 * (T520) THE CHANGES ON ONE PAGE AND WHERE, for its day (null: today) — the one load path every view of them reads.
 * The water's section lines (`navRows` + the release's `lines`) are read only when a change on it covers part of it on
 * this release (T673: any release — the ranges are stream key + metres, placed on THIS release's lines). A failure (lines
 * unreadable, ranges touching nothing) shows the change on the whole water with its ends, and is REPORTED (once per
 * change, water and reason).
 */
export function useInSeasonCovers(store: Pick<RegsStore, "navRows" | "statics"> | null,
                                  lines: Pick<LineReads, "hasLines" | "sectionLine"> | null,
                                  page: InSeasonPage | null, day: Date | null): readonly InSeasonOnPage[] {
  return useCoversState(store, lines, page, day).covers;
}

/** (T2101) The same, and whether they may still come: `useInSeasonCovers` for a reader that says something of the sections no notice covers. */
export const useInSeasonPlaced = (...a: Parameters<typeof useInSeasonCovers>): { readonly covers: readonly InSeasonOnPage[]; readonly pending: boolean } => useCoversState(...a);

/** `useInSeasonCovers` and (T1049 review) whether the page's notices may still come: the feed's first answer not in, or
 *  this page's lines / ends still being read for a change on it (until then the covers are []). */
function useCoversState(store: Pick<RegsStore, "navRows" | "statics"> | null,
                        lines: Pick<LineReads, "hasLines" | "sectionLine"> | null,
                        page: InSeasonPage | null, day: Date | null): { covers: readonly InSeasonOnPage[]; pending: boolean } {
  const { data, pending: feedPending } = useContext(InSeasonContext);
  const iso = isoDayOf(day ?? bcNow());
  const matched = useMemo(() => (data ? joinInSeason(data.feed, data.links, iso).matched : []), [data, iso]);
  // (T1782) an unnamed creek has the notices of its river (and of a lake on the way) that are on tributaries too, in the
  // notice's own region (T623); `on`: the water below it that the notice is read on, null for one known by its title alone
  const creek = page?.creek;
  const here = useMemo(() => (page ? matched.flatMap((c): { c: InSeasonChange; on: PageWater | null }[] => {
    if (!creek) return c.waters?.[page.item] ? [{ c, on: page }] : [];
    if (!inSeasonOnTributaries(c) || !creek.regions.some((r) => r.toLowerCase() === c.region.toLowerCase())) return [];
    if (creek.into.some((w) => inSeasonTributariesOf(c, w.name))) return [{ c, on: null }];
    // past a lake only a notice on the whole river: where a stretch ends at that lake ("downstream of Y Dam"), its creeks are not on it
    return creek.into.filter((w) => c.waters?.[w.item] && (!w.pastLake || c.waters[w.item]!.all)).map((w) => ({ c, on: w }));
  }) : []), [matched, page?.item, page?.ord, creek]);
  const ords = useMemo(() => [...new Set(here.flatMap(({ c, on }) => (on && !c.waters![on.item]!.all ? [on.ord] : [])))], [here]);
  const needs = ords.length > 0;
  const linesKey = ords.join(",");
  const read = useAsync<{ readonly key: string; readonly of: ReadonlyMap<number, WaterLines> }>(
    async () => ({ key: linesKey, of: new Map(await Promise.all(ords.map(async (o) => [o, await waterLines(store!, lines!, o)] as const))) }),
    `inseason-lines:${linesKey}`, needs && !!store && !!lines);
  // (T517) the release's `display.ends`: the words "Where" says (the statics are read once per store, prewarmed). One
  // that could not be read never hides a notice: the changes are shown with no "Where", and that is reported
  const ends = useAsync(async () => (await store!.statics()).ends, `inseason-ends:${store ? idOf(store) : ""}`,
                        !!store && here.length > 0);
  const table = ends.state === "ready" ? ends.value : null;
  const tableWait = ends.state === "loading" && !!store && here.length > 0;
  const pieces = page?.pieces ? page.pieces.join(",") : null;
  const out = useMemo(() => {
    const got = read.state === "ready" && read.value.key === linesKey ? read.value.of : null;
    if (!page || tableWait || (needs && (read.state === "loading" || (read.state === "ready" && !got)))) return [];
    const mine = page.pieces ? new Set(page.pieces) : null;
    const res: InSeasonOnPage[] = [];
    for (const { c, on } of here) {
      if (res.some((p) => p.change === c)) continue;
      const w = on ? got?.get(on.ord) : undefined;
      const onPage = on?.into !== undefined ? new Set([on.into])
        : w && mine ? new Set([...w.partOf].filter(([, ix]) => mine.has(ix)).map(([sid]) => sid)) : null;
      const cover = on ? inSeasonCover(c, on.item, w?.water ?? null, onPage, table) : WHOLE_PAGE;
      if (cover) res.push({ change: c, cover });
    }
    return res;
  }, [page?.item, pieces, here, needs, linesKey, read.state, read.state === "ready" ? read.value : null, table, tableWait]);
  // (no silent fallbacks) a change shown on the whole water because it could not be placed is also reported
  useEffect(() => {
    for (const p of out) {
      // (T517) a "Where" that could not be said: the line is gone, the notice and its sections stay — reported
      const wf = p.cover.whereFailure;
      if (wf && !TOLD.has(`${wf}|${p.change.id}|${page?.item}`)) {
        TOLD.add(`${wf}|${p.change.id}|${page?.item}`);
        reportFailure(new Error(wf));
      }
      const f = p.cover.failure;
      if (!f) continue;
      const k = `${f}|${p.change.id}|${page?.item}`;
      if (TOLD.has(k)) continue;
      TOLD.add(k);
      // (T1016) the lines' read failure goes with it: a 404 of a release the pointer no longer names is told by it
      reportFailure(new Error(f, read.state === "failed" ? { cause: read.error } : undefined));
    }
  }, [out]);
  const pending = !!page && (feedPending === true || tableWait || (needs && read.state === "loading"));
  return { covers: out, pending };
}

/** (T520) The open release's section lines, once per release: what `useInSeasonCovers` places a range on. */
export function useReleaseLines(loader: Pick<ReleaseLoader, "manifest" | "db"> | null): LineReads | null {
  return useMemo(() => (loader ? openLineReads(loader) : null), [loader]);
}

/**
 * The banners on one Regulations page, for its day (null: today): `useInSeasonCovers`, worded; and (T1049 review)
 * `pending`: its notices may still come (the feed's first answer, or this page's lines, not in yet).
 *
 * (T694) An unread notice carries its "New" / "Updated" mark (the inbox's, `InSeasonInboxContext`). Shown on the page,
 * it is SEEN: read in the inbox at once, while this page keeps the mark it was opened with (taken once per notice per
 * water), so the reader is not shown a mark that vanishes under them. (T2115) A `carried` notice says "Updated" until it is matched.
 */
export function useInSeasonBanners(store: Pick<RegsStore, "navRows" | "statics"> | null,
                                   lines: Pick<LineReads, "hasLines" | "sectionLine"> | null,
                                   page: InSeasonPage | null, day: Date | null): { banners: readonly InSeasonBannerVM[]; pending: boolean } {
  const { covers, pending } = useCoversState(store, lines, page, day);
  const inbox = useContext(InSeasonInboxContext);
  const marks = useRef<{ item: string | null; of: Map<string, InboxArrival | null> }>({ item: null, of: new Map() });
  const banners = useMemo(() => {
    if (marks.current.item !== (page?.item ?? null)) marks.current = { item: page?.item ?? null, of: new Map() };
    const of = marks.current.of;
    for (const p of covers) if (!of.has(p.change.id)) of.set(p.change.id, inbox?.markOf(p.change.id) ?? null);
    return covers.map((p) => inSeasonBanner(p.change, p.cover, of.get(p.change.id) ?? (p.change.carried ? "updated" : null), page?.creek ? null : page?.name));
  }, [covers, inbox, page?.item, page?.name, page?.creek]);
  const marked = banners.filter((b) => marks.current.of.get(b.id)).map((b) => b.id).join(",");   // unread ones: a carried notice keeps its mark
  useEffect(() => { if (marked && inbox) inbox.read(marked.split(",")); }, [marked, inbox]);
  return { banners, pending };
}

/** (T700) Whether an inbox row opened this page at one of these notices: true once (the banners open). */
export function useInSeasonFocus(ids: readonly string[]): boolean {
  const inbox = useContext(InSeasonInboxContext);
  const [on, setOn] = useState(false);
  const key = ids.join(",");
  useEffect(() => { if (key && inbox?.takeFocus(key.split(","))) setOn(true); }, [key, inbox]);
  return on;
}

/**
 * (T1967) THE NOTICE THE BELL OPENED THIS PAGE AT, when the picked day is not one of its days: the page keeps the day, shows no such notice,
 * and says why (core `inSeasonOtherDay`). Null: opened another way, or the day has the notice. Kept while the page stays on that water, so
 * the line is there again when the reader comes back to such a day.
 */
export function useInSeasonOtherDay(page: Pick<InSeasonPage, "item"> | null, day: Date | null): string | null {
  const now = useContext(InSeasonContext), inbox = useContext(InSeasonInboxContext);
  const item = page?.item ?? null, iso = isoDayOf(day ?? bcNow());
  const [asked, setAsked] = useState<{ readonly item: string; readonly id: string } | null>(null);
  const here = useMemo(() => new Set((now.data ? joinInSeason(now.data.feed, now.data.links, iso).matched : []).map((c) => c.id)), [now.data, iso]);
  useEffect(() => {
    if (item === null) return;
    const id = now.matched.find((c) => c.waters?.[item] && !here.has(c.id) && inbox?.takeFocus([c.id]))?.id;
    setAsked((a) => (id ? { item, id } : a && a.item !== item ? null : a));
  }, [item, now.matched, here, inbox]);
  const c = asked && asked.item === item && !here.has(asked.id) ? now.matched.find((x) => x.id === asked.id) : undefined;
  return c ? inSeasonOtherDay(c, iso) : null;
}

/** (T518) The sections the water's map outlines for the changes on it today: each change's own sections, or (`all`,
 *  or a failure) every section of the water (`all`). */
export function inSeasonSections(covers: readonly InSeasonOnPage[], all: readonly number[]): number[] {
  const out = new Set<number>();
  for (const p of covers) for (const s of p.cover.sections ?? all) out.add(s);
  return [...out].sort((a, b) => a - b);
}

export interface InSeasonSeenStore { read(): string | null; write(text: string): void }

/** (T230) the ids T230's notice showed on this device: read once, to start the T700 history quiet for them */
function readSeen(store: InSeasonSeenStore | null | undefined): Set<string> {
  if (!store) return new Set();
  try { const t = store.read(); const j = t ? JSON.parse(t) : []; return new Set(Array.isArray(j) ? j.map(String) : []); }
  catch (e) { reportFailure(e); return new Set(); }
}

/** (T694) What a Regulations page asks of the inbox: a notice's mark, reading it, and the notice a row opened it at. */
export interface InSeasonInboxReads {
  markOf(id: string): InboxArrival | null;
  read(ids: readonly string[]): void;
  /** the notice an inbox row opened its water at (its banner opens), once */
  takeFocus(ids: readonly string[]): boolean;
}
export const InSeasonInboxContext = createContext<InSeasonInboxReads | null>(null);

/** (T867) what `inboxObserve` is told: the release in use and the app version */
export interface InboxTrack {
  /** (T1030) `changed`: the release's count of changed waters; `changedFrom`: the release it was counted against (the
   *  count is said only when that is the release this device held before) */
  readonly release: { readonly id: string; readonly day: string | null; readonly changed?: number | null;
                      readonly changedFrom?: string | null } | null;
  readonly app: string | null;
}

export interface InSeasonInboxState {
  /** the list, grouped "New" then "Earlier" (core `inboxVM`) */
  readonly vm: InboxVM;
  /** a notice opened that has no one page to go to: its text (core `inboxDetail`); null: the list */
  readonly detail: InboxDetailVM | null;
  /** the feed could not be read: the inbox's line (`INBOX_WORDS.failure`), else null */
  readonly failure: string | null;
  /** the bell's in-season count (unread) and its words */
  readonly count: number;
  readonly label: string | null;
  /** it opened by itself (an unread notice not on the map yet it has not opened for) */
  readonly open: boolean;
  /** a row tapped: read; its one water's page (`onOpenWater`), else its text */
  pick(id: string): void;
  back(): void;
  /**
   * (T867) the bell's sheet is up (true) or closed (false). Up: what is unread now is this open's "New" and the history
   * reads it (the badge clears); closed: the next open lists it under "Earlier".
   */
  shown(up: boolean): void;
  /** the sheet closed: back to the list, and what it opened by itself for is not opened for again */
  close(): void;
  readonly reads: InSeasonInboxReads;
}

/**
 * (T700, T694) THE IN-SEASON INBOX: this device's history of in-season notices (core `inboxMerge` after every feed read),
 * kept in `store` (per device, nothing sent). Unread count for the bell; "New"/"Updated" marks for the pages; it opens by
 * itself once for a notice not on the map yet (as T230's notice did) — the same sheet the bell opens. A history that
 * cannot be read or saved is REPORTED (`INSEASON_FAILURES.unreadableInbox` / `inboxWrite`), never dropped quietly.
 */
export function useInSeasonInbox(now: InSeasonNow, store: InSeasonSeenStore | null | undefined,
                                 seenStore: InSeasonSeenStore | null | undefined,
                                 onOpenWater: (item: string, id: string) => void,
                                 /** (T867) what the app did: the data release in use (its id, published day, how many waters it changed when
                                  *  it says) and the app's version; a change from the last seen is a row. Null: not known yet. */
                                 track: InboxTrack | null = null,
                                 /** (T867) a data / app update row tapped */
                                 onOpenUpdate: (kind: "data" | "app") => void = () => undefined): InSeasonInboxState {
  const [state, setState] = useState<InboxState | null>(() => {
    if (!store) return null;
    try { return parseInbox(store.read()); }
    catch (e) {
      reportFailure(new Error(INSEASON_FAILURES.unreadableInbox(e instanceof Error ? e.message : String(e))));
      return null;
    }
  });
  const [detail, setDetail] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  /** (T867) the ids unread when the sheet opened: this open's "New" (the history already reads them) */
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  /** the notice a row opened its water's page at, and the mark it had: the page shows it once though it is read now */
  const focus = useRef<{ id: string; mark: InboxArrival | null } | null>(null);
  /** (T1967) a row pressed again: `reads` is told anew, so a page already open on that water looks for its notice */
  const [picks, setPicks] = useState(0);
  const today = isoDayOf(bcNow());
  // the latest history, ahead of the render: two changes in one press (read, then prompted) build on each other
  const stateRef = useRef(state);
  const save = useCallback((next: InboxState) => {
    stateRef.current = next;
    setState(next);
    if (!store) return;
    try { store.write(inboxText(next)); }
    catch (e) { reportFailure(new Error(INSEASON_FAILURES.inboxWrite(e instanceof Error ? e.message : String(e)))); }
  }, [store]);
  // every feed read (and every change of which waters this release holds) folds into the history
  useEffect(() => {
    // (T1994, r82-lost-3) not while the file that links notices to waters is still to come: each would read as not on the map, and the list
    // would open by itself for them
    if (!now.data || now.data.linksLost) return;
    const was = stateRef.current;
    // (T867) a first read: no history, or one only an update row made
    const first = !was || (was.items.length === 0 && !was.known);
    const next = inboxMerge(was, now.data.feed, now, today, first ? readSeen(seenStore) : new Set());
    if (!was || inboxText(next) !== inboxText(was)) save(next);
  }, [now, today, save, seenStore]);
  // (T867) the release in use and the app's version: a change from the last seen is a row (the first time: recorded, no row)
  const trackKey = JSON.stringify(track);
  useEffect(() => {
    if (!track) return;
    const was = stateRef.current;
    const next = inboxObserve(was, track, today);
    if (next !== was) save(next);
  }, [trackKey, today, save]);   // eslint-disable-line react-hooks/exhaustive-deps -- `trackKey` is `track`
  useEffect(() => { if (inboxWantsOpen(state)) setOpened(true); }, [state]);
  const update = useCallback((f: (s: InboxState) => InboxState) => {
    const s = stateRef.current;
    if (!s) return;
    const next = f(s);
    if (inboxText(next) !== inboxText(s)) save(next);
  }, [save]);
  const close = useCallback(() => {
    setOpened(false); setDetail(null);
    update(inboxPrompted);
  }, [update]);
  const upRef = useRef(false);
  const shown = useCallback((up: boolean) => {
    const was = upRef.current;
    upRef.current = up;
    if (!up) {
      setFresh((f) => (f.size ? new Set() : f));
      // (T867 review) a notice that arrived while the sheet was up was listed as New: it is read as the sheet closes
      // (never before it was up: the first call of a mount only says it is not)
      if (was) update(inboxReadAll);
      return;
    }
    setFresh(new Set(inboxUnreadIds(stateRef.current)));
    update(inboxReadAll);
  }, [update]);
  const matchedNow = useRef<ReadonlySet<string>>(new Set());
  matchedNow.current = new Set(now.matched.map((c) => c.id));
  const pick = useCallback((id: string) => {
    const s = stateRef.current;
    update((x) => inboxRead(x, [id]));
    const kind = inboxEventKind(s, id);
    if (kind) { close(); onOpenUpdate(kind); return; }
    const to = inboxTarget(s, id);
    // (T1698) the notices are not read (yet): no page can show it, nor its part be found, so the bell shows its text
    if (!to || !matchedNow.current.has(id)) { setDetail(id); return; }
    focus.current = { id, mark: inboxMark(s, id) };
    setPicks((n) => n + 1);
    close();
    onOpenWater(to.item, id);
  }, [update, close, onOpenWater, onOpenUpdate]);
  const reads = useMemo<InSeasonInboxReads>(() => ({
    markOf: (id) => (focus.current?.id === id ? focus.current.mark : inboxMark(stateRef.current, id)),
    read: (ids) => update((x) => inboxRead(x, ids)),
    takeFocus: (ids) => {
      if (focus.current === null || !ids.includes(focus.current.id)) return false;
      focus.current = null;
      return true;
    },
  }), [update, picks]);   // eslint-disable-line react-hooks/exhaustive-deps -- `picks`: see its own line
  const vm = useMemo(() => inboxVM(state, today, fresh), [state, today, fresh]);
  const count = inboxUnread(state);
  return {
    vm, detail: detail ? inboxDetail(state, detail, today) : null,
    // (T548 item 4) rows of the feed in use that could not be read: said, as the feed whole is when it cannot be read
    // (T548 L5) refused for its rows: the line says how many of how many
    failure: now.failure ? (now.failureRows ? INBOX_WORDS.failureRows(now.failureRows.unread, now.failureRows.of) : INBOX_WORDS.failure)
      : now.data?.linksLost && !now.pending ? INSEASON_WORDS.missing     // (T1994) the list does not have them: it says so, never "No notifications"
      : now.data?.feed.unread ? INBOX_WORDS.unreadRows(now.data.feed.unread) : null,
    count, label: count ? INBOX_WORDS.badge(count) : null,
    open: opened, pick, back: () => setDetail(null), shown, close, reads,
  };
}
