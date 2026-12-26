/**
 * THE REGULATIONS PAGE'S HOOKS (T11): open + pair the regs store once per release loader, resolve a tap to the store's
 * inputs on THE ONE DAY, and hold who is fishing for the session. Headless: they return data; the water screen (T23)
 * draws it.
 *
 * RECONCILED WITH THE TICKET (written for a `regs.sqlite` URL + an injected opener, before D22/P11): the store is opened
 * through the release LOADER (T01 already hands it to the water screen: `WaterScreen.loader`), so `useRegsStore(loader)`
 * replaces `useRegsStore(source, regsUrl, openDb)` and no `openRegsDb` prop is threaded through Shell/App. The pairing
 * is the store's own (`openRegsStore`: the tiles drawn, then each file against water), not `BundleInfo` digests.
 *
 * THE OWNER RULE (decisions.md, "The backend answers; the app only reads"): nothing here decides a regulation. The store answers; these hooks only say
 * which day and which target to ask about, and hand the answer on.
 *
 * THE T09 SEAM: `loadRegsInputs` (tap → `RegsInputs`) and `targetFor` (tapped section → part) are T09's, in
 * `@app/data/regs`. `useRegsTarget` / `useRegulations` take them as their last argument (a test injects its own) and
 * default to T09's two functions (T21 bound them when it drew the page).
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { accessNeedsWeights, buildRegsPage, imperialDeep, offlineAs, reported, headerOf, methodClassOn, pageAccessNotices as coreAccessNotices, partAccess, reportFailure, NO_ACCESS_DRAW, ACCESS_FAILED_DRAW, ACCESS_LOST_DRAW, type AccessDraw,
         salmonCardLive, tapDay, type AccessNotice, type Day, type RegsInputs,
         type PartPlaces, type RegsPage, type RegsTarget, type SalmonCardLiveVM,
         type Weekday, type Who, bcNow, now as clockNow, pagePlaceChips, placeDrainIds, type PlaceChip,
         dfoGap, dfoReadAt, dfoRegionsOf, salmonFeedLine, type DfoGap, finfishOfSections, mayCloseWithSalmon, START_COMING_MAX_MS, type FinfishYear, type RuleIndex, loadOnceBy, type OnceBy } from "@app/core";
import { downstreamWater, openProbe, type SalmonOnDevice, type ItemId, type WaterSource, type SectionId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
/** a bundle region, as the loader names it */
type Region = Awaited<ReturnType<ReleaseLoader["regionsOf"]>>[number];
import { itemsOfSections, loadRegsInputs, openRegsStore, RegsStoreError, siblingItems, targetFor, warmRegsStore, type RegsExpect,
         type RegsLoader, type RegsStore } from "@app/data/regs";
import { answerFor, askedFor, useAsync, useAsyncQuiet, useBoundedHold, type Async } from "./async";
import { askOnce, peekAnswer } from "./answers";
import { useAskAgain, useRetried } from "./askAgain";

/** (T286) The test bed's "before" build (`EXPO_PUBLIC_REGS_ONE_BY_ONE=1`): no page held, every open read afresh. */
const oneByOne = (): boolean => (globalThis as { __regsOneByOne?: boolean }).__regsOneByOne === true;
import { useFeedVersion } from "./feedVersion";
import { searchIndexOf } from "./hooks/water";
import { useBcToday } from "./today";
import { useUnits } from "./units";
import type { MapEntries } from "./waterMap";

// ── the store ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A stable number per object (a loader, a store): part of a hook's key, so a NEW loader is a new question. */
const ids = new WeakMap<object, number>();
let nextId = 0;
/** A number per object, for a hook's key. */
export const idOf = (o: object): number => { let i = ids.get(o); if (i === undefined) ids.set(o, i = ++nextId); return i; };

/** The module cache's key within one loader: what the store is held to (`expect.tiles`; absent = the manifest's). */
export function regsStoreKey(loader: Pick<RegsLoader, "release">, expect: RegsExpect = {}): string {
  return `${loader.release}#${expect.tiles === undefined ? "manifest" : expect.tiles ?? "none"}`;
}

const stores = new WeakMap<RegsLoader, OnceBy<string, RegsStore>>();

/**
 * One open + pairing per (loader, expectation), shared by every screen. A refusal is cached too — the same release
 * against the same tiles is refused the same way, so it is never retried in a loop. A failure that is not a refusal (a
 * fetch that failed) is dropped from the cache: the next ask tries again. Once open, `statics()` and `rules()` are
 * prewarmed (the page needs both for any tap; their own caches hold the promise).
 */
export function loadRegsStore(loader: RegsLoader, expect: RegsExpect = {}): Promise<RegsStore> {
  let byKey = stores.get(loader);
  if (!byKey) stores.set(loader, byKey = loadOnceBy({ keep: (e) => e instanceof RegsStoreError }));
  return byKey.get(regsStoreKey(loader, expect), () => {
    const p = openRegsStore(loader, expect);
    p.then((st) => { st.statics().catch(() => {}); st.rules().catch(() => {}); }, () => {});   // said by the ask itself
    return p;
  });
}

/**
 * (T286) THE FIRST TAP AS FAST AS THE NEXT: what any tap's page needs, done before the reader taps — the store opened and
 * paired, what every page reads whole once (data `warmRegsStore`: statics, rules, licensing, section notes, carried
 * units; regs-sid / core open), geo opened, and (`files`, a
 * phone, where every file is already on the device) every region file opened too. Before this the first tap of a
 * session paid for all of it (~0.5 s on the emulator, the spinner's threshold). A failure is dropped: the tap asks again.
 */
export async function prewarmRegs(loader: RegsLoader, { files = false }: { files?: boolean } = {}): Promise<void> {
  const st = await loadRegsStore(loader);
  await Promise.all([warmRegsStore(st), loader.manifest.files.geo ? loader.db("geo").catch(() => null) : null]);
  if (!files) return;
  for (const name of Object.keys(loader.manifest.files))
    if (/^regs-(?!sid$)/.test(name)) await loader.db(name as never).catch(() => null);
}

/**
 * (T737) `f` (an opener's question about a water: its part), with `warm` told the water first — so
 * what the page will read beside its rules is asked the moment the opener knows the water, beside the question's own
 * reads. The answer is `f`'s, unchanged.
 */
export function warmedFirst<A extends readonly unknown[], R>(warm: ((item: ItemId) => void) | undefined,
                                                             f: (item: ItemId, ...rest: A) => R): (item: ItemId, ...rest: A) => R {
  return (item, ...rest) => { warm?.(item); return f(item, ...rest); };
}

/**
 * (T737, owner 2026-11-15: "it still feels slow") WHAT A NAMED WATER'S OPEN WAITS ON BESIDE ITS PART, asked the moment
 * the opener knows the water (its part question, `warmedFirst`): `geo` (its parts and boxes — the part question and
 * every view's parts read it). It was asked only after the water slice (0.9 + 2.4 s in series, measured on staging); now
 * the two come together. Nothing else is asked here: on a slow line (~1 Mbit/s measured) `access` asked beside them
 * held the readable page back by its share of the line, and the page asks it as before. The same loader open the page
 * makes later, so nothing is fetched twice; a failure is not kept (the loader forgets it) and the page's own read of
 * the same file asks again and says it — nothing is hidden by dropping it here. An unnamed reach (null): nothing.
 */
export function warmWaterPage(loader: Pick<ReleaseLoader, "manifest" | "db">): (item: ItemId | null) => void {
  return (item) => {
    if (item !== null && loader.manifest.files.geo) void loader.db("geo").catch(() => { /* the page's read says it */ });
  };
}

/**
 * (T737, 2026-11-15) WHAT AN UNNAMED REACH'S PAGE WAITS ON, asked together the moment its tap is known to be unnamed
 * (`OpenerOptions.unnamed`). The page reads, in series: `regs-sid` (1.2 MB whole: the section's answer key and place),
 * THEN its key's row in the water — routed to the focus region's 0.17 MB `water-<r>` slice only once the key was read —
 * THEN `access` (0.2 MB, asked by the page's subject once its inputs are in); beside them `down` (1.2 MB whole: "Tributary
 * of …"). Measured on staging (desktop, 3 s after paint): `water-<r>` started 5.9 s after the tap, when `regs-sid` was
 * in. Asked here they all go out at once (the same loader opens the page makes later: nothing is fetched twice). The
 * region slice is the map's focus region's (`warmSlice`: a tap in another region than the map's centre reads its own
 * slice later, as before). A failure is not kept (the loader forgets it) and the page's own read of the same file asks
 * again and says it — nothing is hidden by dropping it here.
 */
export function warmUnnamedPage(loader: Pick<ReleaseLoader, "manifest" | "db" | "access" | "warmSlice">): () => void {
  return () => {
    const f = loader.manifest.files;
    if (f["regs-sid"]) void loader.db("regs-sid").catch(() => { /* the page's read says it */ });
    if (f.down) void loader.db("down").catch(() => { /* the page's read says it */ });
    void loader.warmSlice?.("water").catch(() => { /* the page's read says it */ });
    void loader.access().catch(() => { /* the page's read says it */ });
  };
}

/**
 * (T737, 2026-11-15) THE REGIONS A WATER'S PARTS ARE IN (their answer keys' regions, `regionsOf`): what the background
 * prefetch fetches next for an open water (`BackgroundPrefetch.want`) — a Fraser part in Region 2 opens a page whose
 * other parts are in 3, 5 and 7A. The page reads only its own part's region file; these are for a step or the parts list.
 */
export async function waterRegionsOf(loader: RegsLoader & Pick<ReleaseLoader, "regionsOf">, item: ItemId): Promise<Region[]> {
  const store = await loadRegsStore(loader);
  const ord = await store.itemOrd(item);
  if (ord === null) return [];
  const akeys = [...new Set((await store.parts(ord)).map((p) => p.akey))].filter((a): a is number => a !== null);
  return [...new Set((await Promise.all(akeys.map((a) => loader.regionsOf(a)))).flat())];
}

/**
 * (T58) A water's split-lake areas, itself among them, read through this release's store (`siblingItems`): what the
 * opener (`useOpenWater`'s `group`) keeps on a frame so another area of a lake held is that lake, not a second one.
 */
export function regsGroupOf(loader: RegsLoader): (item: ItemId) => Promise<readonly ItemId[]> {
  return async (item) => (await siblingItems(await loadRegsStore(loader), item)) as readonly ItemId[];
}

/**
 * The store for this release. `failed` with a `RegsStoreError` (its `why`: format / version / digest / missing …) → the
 * page says "Regulations unavailable" with the reason. `ready(null)`: no loader (no release is open — a screen mounted alone in a test).
 */
export function useRegsStore(loader: RegsLoader | null, expect: RegsExpect = {}): Async<RegsStore | null> {
  const key = `regs-store:${loader ? `${idOf(loader)}:${regsStoreKey(loader, expect)}` : ""}`;
  return useAsync(async () => (loader ? loadRegsStore(loader, expect) : null), key);
}

/**
 * (T1342) THE SAME STORE (`loadRegsStore`, one cached load per release), READ WITHOUT REPORTING ITS FAILURE: for a read made beside
 * the views that read the store themselves (the view strip's fit), whose own `useRegsStore` reports the one fault (`useAsyncQuiet`).
 */
export function useRegsStoreQuiet(loader: RegsLoader | null): Async<RegsStore | null> {
  return useAsyncQuiet(async () => (loader ? loadRegsStore(loader) : null), `regs-store:${loader ? `${idOf(loader)}:${regsStoreKey(loader, {})}` : ""}`);
}

// ── the T09 functions ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** T09 `loadRegsInputs`: everything the page reads for one tap on one day. */
export type LoadRegsInputs = (store: RegsStore, target: RegsTarget, day: Day, weekday: Weekday, calendarYear: number) => Promise<RegsInputs>;
/** T09 `targetFor`: the part a tap on `section` of `item` opens. */
export type TargetFor = (store: RegsStore, item: string, section: number | null) => Promise<RegsTarget>;

/** A target as a key: `part:<item>:<partIx>` | `section:<handle>`. */
export const regsTargetKey = (t: RegsTarget): string => (t.kind === "part" ? `part:${t.item}:${t.partIx}` : `section:${t.handle}`);

/**
 * The part the water screen opens for `item` (and the tapped section, when one was tapped). (T53) An UNNAMED reach (no
 * item) is answered by its section: the target is `{kind: "section", handle}` (the store's `section_akey` →
 * `section_place`, T09's section branch), never a part.
 */
/** (T1060 review) one wrapper per held answer: `useAsync` tells a peeked answer by identity, and a new wrapper each render handed out a new Async each render (T286). */
const WRAPPED = new WeakMap<object, { key: string; w: { key: string; v: RegsTarget } }>();
function wrapHeld(key: string, v: RegsTarget): { key: string; v: RegsTarget } {
  const had = WRAPPED.get(v);
  if (had && had.key === key) return had.w;
  const w = { key, v };
  WRAPPED.set(v, { key, w });
  return w;
}

export function useRegsTarget(store: RegsStore | null, item: ItemId | null, section: SectionId | null,
                              targetForPart: TargetFor = targetFor, ask: typeof useAsync = useAsync): Async<RegsTarget | null> {
  const key = `regs-target:${store ? idOf(store) : ""}:${item ?? ""}:${section ?? ""}`;
  const asks = !!store && (item !== null || section !== null);
  // (T286) asked once per store and held (`askOnce`): a water opened again has its target in the very first render
  const fresh = targetForPart === targetFor;
  // (T1060 item 3) the answer names its question: the render after the key changes never holds the last water's target
  const got = ask(askedFor(key, async () => (!store ? null : item
    ? (fresh && !oneByOne() ? askOnce(store, key, () => targetForPart(store, item, section), Infinity) : targetForPart(store, item, section))
    : section !== null ? { kind: "section", handle: section } as RegsTarget : null)), key, asks, undefined,
    () => { const p = store && item && fresh && !oneByOne() ? peekAnswer<RegsTarget>(store, key, Infinity) : null; return p ? { value: wrapHeld(key, p.value) } : null; });
  return useMemo(() => answerFor(got, key), [got, key]);
}

/**
 * (T53) An unnamed reach's name, as the store words it ("Unnamed stream · Region 1": `unnamedName`, the same name its
 * Regulations page heads with), so its Conditions view is titled as its Regulations view is. Disabled for a named water.
 */
export function useUnnamedName(store: RegsStore | null, item: ItemId | null, section: SectionId | null): Async<string | null> {
  const asks = !!store && item === null && section !== null;
  return useAsync(async () => (asks ? store!.unnamedName(section!) : null),
    `unnamed-name:${store ? idOf(store) : ""}:${asks ? section : ""}`, asks);
}

// ── where an unnamed reach flows (T53) ──────────────────────────────────────────────────────────────────────────────

/**
 * `downstreamWater` (@app/data: the first named water down the reach's flow pointers) for an unnamed reach on screen;
 * disabled (loading, never asked) for a named water or no section. Feeds the header's "Tributary of …" line.
 */
export function useDownstreamWater(source: Pick<WaterSource, "traceToGauge" | "waterFor">, item: ItemId | null,
                                   section: SectionId | null): Async<{ item: ItemId; name: string; kind: string } | null> {
  const asks = item === null && section !== null;
  return useAsync(async () => (asks ? downstreamWater(source, section!) : null), `downstream:${asks ? section : ""}`, asks);
}

/**
 * (T387) WHAT A REGULATIONS PAGE IS ABOUT — read off its inputs, never off the tap: a named water's PART (the target a
 * tap, a search, a flow or a part pick all resolve to), or an unnamed reach's section (its page is that section's). Every
 * part-level fact on the page (access, the Salmon card, …) is asked by this, so no tap on a part can answer differently.
 */
export type PageSubject =
  | { readonly kind: "part"; readonly item: string; readonly ord: number; readonly partIx: number; readonly parts: number }
  | { readonly kind: "section"; readonly sid: number };

export function pageSubjectOf(inputs: RegsInputs | null): PageSubject | null {
  if (!inputs) return null;
  if (inputs.item) return { kind: "part", item: inputs.item.id, ord: inputs.item.ord, partIx: inputs.partIx,
                            parts: inputs.item.parts.length };
  return inputs.target.kind === "section" ? { kind: "section", sid: inputs.target.handle } : null;
}

/** A subject as a key (`part:<ord>:<partIx>/<parts>` | `section:<sid>`). */
const pageSubjectKey = (s: PageSubject | null): string =>
  !s ? "" : s.kind === "part" ? `part:${s.ord}:${s.partIx}/${s.parts}` : `section:${s.sid}`;

/** The sections a page is about: its part's (the water's `part_section`, through the store's `navRows`), or its one. */
async function pageSections(store: Pick<RegsStore, "navRows">, s: PageSubject): Promise<number[]> {
  if (s.kind === "section") return [s.sid];
  return (await store.navRows(s.ord)).sections.filter((x) => x.partIx === s.partIx).map((x) => x.sid);
}

/**
 * (T54, T147, T367, T387) WHAT A PAGE SAYS ABOUT ACCESS — the PART's, the same for every tap on it (owner 2026-11-04:
 * "in the one section not all clicks are equal"): paint's no-access rows and the `access` file's gentler ones (permit-only
 * land, reserves, private land) over every section of the page's subject, pooled by core (`partAccess`: each area with
 * the share of the part it covers, the sections weighed by their length along the water — the store's `partLengths`,
 * read only when the sections differ; a section unmeasured says no share) and worded by core (`pageAccessNotices`:
 * the banner, then the note). Empty: nothing to say.
 */
export async function regsAccessNotices(loader: Pick<ReleaseLoader, "paint" | "access">,
                                        store: Pick<RegsStore, "navRows" | "partLengths">,
                                        subject: PageSubject): Promise<AccessNotice[]> {
  // the gentle file failing costs only the gentle note: the no-access banner is paint's alone, and must never be
  // silenced by it. (T368, owner Q4) Never a silent drop: a failure that is not the line being down is REPORTED. The
  // loader forgets a failed fetch, so the next page asks again.
  const gentleOf = loader.access().catch(reported(null));
  const [paint, gentle, sids] = await Promise.all([loader.paint(), gentleOf, pageSections(store, subject)]);
  const rows = sids.map((sid) => [...paint.access.of(sid), ...(gentle?.of(sid) ?? [])]);
  let lengths: (number | null)[] | null = null;
  if (subject.kind === "part" && accessNeedsWeights(rows)) {
    const m = await store.partLengths(subject.ord, subject.partIx);
    lengths = sids.map((sid) => m.get(sid) ?? null);
  }
  const word = subject.kind === "section" ? "section" : subject.parts > 1 ? "part" : "water";
  return coreAccessNotices(partAccess(rows, lengths), word);
}

/**
 * (T1358, T1357) WHAT A PAGE DRAWS FOR ACCESS: its row of the release's `access-tags` file, as Python wrote it — no
 * threshold, no word, no order here. The page's subject picks the row: a part with no join, its part row; a part inside an
 * entry `mergeNav` joined, THE JOINED ENTRY'S row, looked up by (item, its sorted `pieces`) — `pieces` are the map's
 * (`useMapEntries`, the live salmon reading), so the Rules header, the Parts sheet and the map agree on what is joined, and a
 * feed that joins two pieces or parts them again changes the tags with no new release; an unnamed section, its section row.
 *
 * A file that is there and cannot be read, or a part it holds no row for (T1357's check makes that a release defect), is
 * REPORTED and SHOWN as one plain line (`kind: "failed"`): never the banner, never a guess, never an empty header that
 * reads as "no restriction".
 *
 * ONLY A RELEASE WITHOUT THE FILE (a cached release cut before T1357: the manifest names none) keeps the 0.10 banner and
 * note (`regsAccessNotices`, core's `pageAccessNotices`); delete that path when the oldest release the app may hold ships tags.
 */
export async function regsAccessDraw(loader: Pick<ReleaseLoader, "paint" | "access" | "accessTags">,
                                     store: Pick<RegsStore, "navRows" | "partLengths">,
                                     subject: PageSubject, pieces: readonly number[] | null): Promise<AccessDraw> {
  let file;
  try {
    file = await loader.accessTags();
  } catch (e) {
    reportFailure(e);
    return ACCESS_LOST_DRAW;
  }
  if (file === null) return { kind: "banner", notices: await regsAccessNotices(loader, store, subject) };
  try {
    return { kind: "tags", frame: subject.kind === "part" ? file.part(subject.ord, pieces ?? [subject.partIx]) : file.section(subject.sid) };
  } catch (e) {
    reportFailure(e);
    return ACCESS_FAILED_DRAW;
  }
}

/** (T211, T387) Which sections a page's Salmon card is about: its subject's; and the part's answer key. */
export interface SalmonPage {
  readonly subject: PageSubject;
  /** (owner 2026-10-28) the part's answer key: its bundle regions name the salmon slices the card reads (null: all) */
  readonly akey?: number | null;
}

/** The salmon files of a page's own region (owner 2026-10-28; a page with no key reads them all) and its sections. Null: none shipped. */
export async function pageSalmon(loader: Pick<SalmonLoader, "salmon" | "regionsOf">, store: Pick<RegsStore, "navRows">, page: SalmonPage) {
  const [f, sids] = await Promise.all([
    (page.akey != null && loader.regionsOf ? loader.regionsOf(page.akey) : Promise.resolve([]))
      .then((regions) => loader.salmon(regions.length ? regions : undefined)),
    pageSections(store, page.subject)]);
  return f && { f, sids };
}

export type SalmonLoader = Pick<ReleaseLoader, "salmon"> & Partial<Pick<ReleaseLoader, "regionsOf" | "method"> & SalmonOnDevice>;

/**
 * (T211) THE SALMON CARD a Regulations page draws under the provincial rules (option A): the release's DFO salmon for
 * (T387) every section of the page's part — never the tapped section alone — through the store's `navRows`, worded by
 * core (`salmonCard`). Null where the release ships no salmon. A water DFO does not list reads "Salmon — closed".
 */
export async function salmonCardFor(loader: SalmonLoader, store: Pick<RegsStore, "navRows">,
                                    page: SalmonPage, on: Date, today: Date): Promise<SalmonCardLiveVM | null> {
  const read = await pageSalmon(loader, store, page);
  if (!read) return null;
  const { f, sids } = read;
  // (owner 2026-10-28: "bait and fly rules also apply to salmon") the provincial gear marks on the page that day
  // (T368) offline: no gear marks; any other failure fails the card (said with Try again, reported) — never a card
  // silently missing its gear rules
  const m = loader.method ? await loader.method().catch(offlineAs(null)) : null;
  const gear = openProbe.work("salmon gear", () => (m ? [...new Set(sids.map((sid) => methodClassOn(m, sid, on)))] : []));
  return openProbe.work("salmon card", () => salmonCardLive(f, { sids, item: page.subject.kind === "part" ? page.subject.item : null, gear }, on, today));
}

export function useSalmonCard(loader: SalmonLoader | null, store: Pick<RegsStore, "navRows"> | null,
                              page: SalmonPage | null, mapDay: Date | null,
                              /** (T254) a new number asks again (Try again; the line coming back after a failure) */
                              retry = 0): Async<SalmonCardLiveVM | null> {
  const asks = !!loader && !!store && !!page;
  const today = useBcToday();             // (T551) no day picked = today, which rolls over at midnight
  const on = mapDay ?? today;
  // (T1670) a picked day the clock then reaches is "today" in the card's words: another card
  const dayKey = `${on.getFullYear()}-${on.getMonth() + 1}-${on.getDate()}${sameDate(on, today) ? "" : ":picked"}`;
  // (owner 2026-10-29) a DFO feed the update service took redraws the open page's card in place: a refresh
  const dfo = useFeedVersion("dfo");
  const at = `salmon:${loader ? idOf(loader) : ""}:${store ? idOf(store) : ""}:${pageSubjectKey(page?.subject ?? null)}:${page?.akey ?? ""}`;
  const key = `${at}:${dayKey}` + (retry ? `:r${retry}` : "");
  const live = useAsync(async () => (asks ? salmonCardFor(loader!, store!, page!, on, today) : null), `${key}#${dfo}`, asks, key);
  // (T1949, owner 2026-12-25: "The page comes after 3 seconds.") a slow feed: the card from the DFO closures saved on this device
  // stands in, as the page's finfish closure does (`useFinfishClosure`), so a closed page that waits for its card is not empty
  const coming = asks && live.state === "loading";
  // waited for once per page (`waited`): a step to another day while the feed is still out does not wait again
  const [waited, setWaited] = useState<string | null>(null);
  const over = !useBoundedHold(coming, FINFISH_FEED_MS, at);
  const slow = coming && (over || waited === at);
  useEffect(() => { if (slow) setWaited(at); else if (live.state === "ready" && asks) setWaited(null); }, [slow, at, live.state, asks]);
  const saved = useAsync(askedFor(key, () => salmonCardFor({ ...onDevice(loader!), ...(loader!.method ? { method: () => loader!.method!() } : {}) },
                                                           store!, page!, on, today)), `device:${key}`, slow);
  const card = useMemo(() => { const s = answerFor(saved, key); return slow && s.state === "ready" ? s : live; }, [saved, key, slow, live]);
  const units = useUnits();   // (T1458) the card's size limits, as the page's: "50 cm (19.7 in)" under Imperial
  return useMemo(() => (units === "metric" || !card.value ? card : { ...card, value: imperialDeep(card.value, units) } as typeof card), [card, units]);
}

/** The loader answering from this device's files (`salmonOnDevice`), never from the live feed; one with no feed is that already. */
export const onDevice = (l: SalmonLoader): Pick<SalmonLoader, "salmon" | "regionsOf"> => ({
  salmon: (r) => (l.salmonOnDevice ? l.salmonOnDevice(r) : l.salmon(r)),
  ...(l.regionsOf ? { regionsOf: (a: number) => l.regionsOf!(a) } : {}),
});

/** (T1747) How long a page waits for the live DFO feed before the files on the device answer in its place. */
export const FINFISH_FEED_MS = 3_000;

const NO_FINFISH: { readonly finfish: readonly string[]; readonly finfishYear: FinfishYear } = { finfish: [], finfishYear: [] };

/** Whether DFO closes a page's water to all fishing that day: its words ([] no), or null while nobody knows. */
export interface FinfishClosure {
  readonly words: readonly string[] | null;
  /** (T1784) the same closure over the book's year, for the year bars; null with `words` */
  readonly year: FinfishYear | null;
  /** nothing is known yet, and the first answer is on its way */
  readonly coming: boolean;
  /** (T1748) the read failed and none has answered since; it is asked again by itself */
  readonly missing: boolean;
  /** (T1820) what to say about the answer: DFO's closures not checked, or checked too long ago; null: nothing */
  readonly gap: DfoGap | null;
  /** (T1820) "Checked with DFO …", the Salmon card's own line; null: no live feed */
  readonly checked: string | null;
  /** (T1820) the reader's Try again */
  readonly again: () => void;
}

/**
 * (T1747) DFO'S FINFISH CLOSURE, READ ON ITS OWN. The page took it from its Salmon card, and the card also waits for the gear file
 * (383 KB), which says nothing about the closure: a river DFO closes said "Open, trout 2 a day" for seconds after DFO's answer was
 * there. This reads the salmon files alone, once per page: another day is worked out from the same files, with no wait.
 */
export function useFinfishClosure(loader: SalmonLoader | null, store: Pick<RegsStore, "navRows"> | null,
                                  page: SalmonPage | null, mapDay: Date | null): FinfishClosure {
  const asks = !!loader && !!store && !!page;
  const today = useBcToday(), on = mapDay ?? today;
  const dfo = useFeedVersion("dfo");
  const ask = useAskAgain();
  const key = `finfish:${loader ? idOf(loader) : ""}:${store ? idOf(store) : ""}:${pageSubjectKey(page?.subject ?? null)}:${page?.akey ?? ""}`;
  const read = answerFor(useAsync(askedFor(key, () => pageSalmon(loader!, store!, page!)), `${key}#${dfo}${ask.n ? `:r${ask.n}` : ""}`, asks, key), key);
  const missing = useRetried(ask, read.state, key) && asks;
  const dayKey = `${on.getFullYear()}-${on.getMonth() + 1}-${on.getDate()}`;
  const coming = asks && read.state === "loading" && !missing;
  // the feed is slow (a phone on a weak line waits up to a minute for it): the files on this device answer meanwhile
  const slow = !useBoundedHold(coming, FINFISH_FEED_MS, key) && coming;
  const device = answerFor(useAsync(askedFor(key, () => pageSalmon(onDevice(loader!), store!, page!)),
    `device:${key}`, slow), key);
  const got = read.state === "ready" ? read : slow && device.state === "ready" ? device : null;
  const said = useMemo(() => (!asks || !got ? null : got.value ? finfishOfSections(got.value.f, got.value.sids, on) : NO_FINFISH),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the day's identity is its date, not the Date object
    [asks, got?.value, !got, dayKey]);
  // (T1820) the wait for DFO used up with no answer at all: not checked either
  const waited = !useBoundedHold(coming && said === null, FINFISH_HOLD_MAX_MS, key) && coming && said === null;
  const v = got?.value ?? null;
  const gap = !asks || got?.value === null ? null : dfoGap({ missing: missing || waited, readAt: v ? dfoReadAt(v.f, v.sids) : undefined, now: clockNow() });
  return { words: said && said.finfish, year: said && (said.finfishYear ?? NO_FINFISH.finfishYear), coming: coming && said === null, missing, gap,
           again: ask.again, checked: v ? salmonFeedLine(v.f, dfoRegionsOf(v.f, v.sids)) : null };
}

/**
 * (T1747, owner 2026-12-22: "we should optimise load order for this to be as minimal as possible") THE SALMON FILES OF THE WATER BEING
 * OPENED, asked for as soon as its region is known: beside the region's rules (0.5 MB), not after them, so a page that waits for
 * DFO's closure waits less. Nothing is drawn from here: the loader keeps the files, and `useFinfishClosure` reads and reports them.
 */
export function useSalmonAhead(loader: SalmonLoader | null, store: Pick<RegsStore, "itemOrd" | "parts" | "sectionAkey"> | null,
                               target: RegsTarget | null): void {
  const at = target ? regsTargetKey(target) : null;
  useEffect(() => {
    if (!loader?.regionsOf || !store || !target) return;
    let live = true;
    void (async () => {
      const ord = target.kind === "part" ? await store.itemOrd(target.item) : null;
      const akey = target.kind === "section" ? await store.sectionAkey(target.handle)
        : ord === null ? null : (await store.parts(ord))[target.partIx]?.akey ?? null;
      const regions = akey ? await loader.regionsOf!(akey) : [];
      if (live && regions.length) await loader.salmon(regions);
    })().catch(reported(undefined));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the target's identity is its key
  }, [loader, store, at]);
}

/** (T1747) The longest a page open by the rule book waits for DFO's answer: past it a weak line would hold every page. */
export const FINFISH_HOLD_MAX_MS = 10_000;

/**
 * (T1747, owner 2026-12-22: the page "waits until it knows") HOLD A PAGE THAT IS OPEN BY THE RULE BOOK while DFO's closure is on its
 * way: it never says "Open" first and "Closed" after. A page closed by the book, tidal or outside B.C. never waits: DFO cannot
 * change it (`closeForFinfish`).
 */
export function useFinfishHold(page: RegsPage | null, closure: Pick<FinfishClosure, "coming">): boolean {
  return useBoundedHold(closure.coming && page?.status === "open", FINFISH_HOLD_MAX_MS, page ? regsTargetKey(page.target) : "");
}

/**
 * (T1413 / T1052 leftover, owner 2026-12-11 "Hold the wait (Recommended)") HOLD THE PAGE'S WAIT FOR ITS SALMON CARD on a
 * page the card may still make one block (core `mayCloseWithSalmon`: closed, salmon not known yet; T1126 part year too). Stepping a
 * part or a day asks the card again (`useSalmonCard` waits per part and day), and the page drawn before it lands said the
 * closure twice, then merged. True while `coming` (a card is coming for THIS water: the release ships salmon, the page is
 * not tidal, and it is still loading; a page no card comes for never waits) and the page could merge, for at most
 * `START_COMING_MAX_MS` (the T1049 start-link bound, the feed's own give-up): past it the page draws with the card's
 * pending face, as without the hold.
 */
export function useSalmonHold(page: RegsPage | null, rules: RuleIndex | null, coming: boolean): boolean {
  return useBoundedHold(coming && !!page && !!rules && mayCloseWithSalmon(page, rules), START_COMING_MAX_MS);
}

/**
 * (T387, T1358) The page's access draw (`regsAccessDraw`): asked by the page's subject and its entry's pieces alone — the
 * tap is not an input. THE ROW OF THE ENTRY THE MAP IS DRAWING RIGHT NOW: `entries` is `useMapEntries`, whose `mergeNav`
 * joins nothing while the live salmon reading is loading, stuck or failed (and the group unread or failed: `entries` null),
 * so the part's own row; when the reading lands and joins, the joined row, at the moment the map flips. The page is never
 * blank for a join it cannot know (a no-access part must show its tag). One hook for every view that draws the tags.
 * (T1816, owner 2026-12-23) THE FILE IS ASKED WITH THE PAGE'S OWN FILES, not after them: "Open, trout 4 a day" stood alone for
 * 1 to 3 s on a first visit to Coquitlam Lake before "No public access" came above it. A failure is not kept (the loader
 * forgets it): the page's own read asks again and says it.
 * (T1976, owner 2026-12-25 on r81-twin-5) A FILE THAT DID NOT COME IS ASKED FOR AGAIN, by the reader's "Try again" and by itself
 * (`useRetried`): the line stayed for good, with "Open" under it, on a lake the public may not go to. The line stays until the
 * answer is in. A file that is here and holds no row for the page is not asked again: it would say the same.
 */
export function useAccessNotices(loader: Pick<ReleaseLoader, "paint" | "access" | "accessTags"> | null,
                                 store: Pick<RegsStore, "navRows" | "partLengths"> | null,
                                 subject: PageSubject | null,
                                 /** the map's entries (`useMapEntries`): which pieces hold each part; null: none read, each part alone */
                                 entries: Pick<MapEntries, "pieces"> | null = null): Async<AccessDraw> {
  useEffect(() => {
    if (loader && store) void loader.accessTags().catch(() => { /* the page's read says it */ });
  }, [loader, store]);
  const asks = !!loader && !!store && !!subject;
  const pieces = subject?.kind === "part" ? entries?.pieces.get(subject.partIx) ?? [subject.partIx] : null;
  const page = `access:${loader ? idOf(loader) : ""}:${store ? idOf(store) : ""}:${pageSubjectKey(subject)}`;
  // `sameAs` = the page: a join changing the pieces is a REFRESH, the row on screen stays until the new one is in
  const ask = useAskAgain();
  const read = useAsync(async () => (asks ? regsAccessDraw(loader!, store!, subject!, pieces) : NO_ACCESS_DRAW),
                        `${page}:${pieces?.join(",") ?? ""}${ask.n ? `:r${ask.n}` : ""}`, asks, page);
  const lost = read.value?.kind === "failed" && !!read.value.lost;
  useRetried(ask, lost ? "failed" : read.state, page);
  return useMemo(() => (lost ? { ...read, value: { ...ACCESS_LOST_DRAW, again: ask.again } } as typeof read : read), [read, lost, ask.again]);
}

/**
 * (T1191, owner P3) THE PAGE'S PLACE CHIPS (core `pagePlaceChips`), for the entry the map draws right now (`entries`, as
 * `useAccessNotices`: the part alone until a live salmon reading joins it). A side part's "Drains to <water>" names its water
 * from the search index (`searchIndexOf`), read only when a chip needs a name; a name the index lacks fails the hook (the
 * one reporter, `useAsync`) and no place chip is drawn. A release without the facts: none.
 */
export function usePlaceChips(source: WaterSource, inputs: RegsInputs | null,
                              entries: Pick<MapEntries, "pieces"> | null = null): Async<readonly PlaceChip[]> {
  const pieces = inputs?.item ? entries?.pieces.get(inputs.partIx) ?? null : null;
  const asks = !!inputs?.partPlace && !!inputs.item;
  // a new day's inputs (or a join) is a REFRESH of the same page: the chips on screen stay until the new ones are in
  const page = `place-chips:${idOf(source)}:${inputs?.item?.id ?? ""}:${inputs?.partIx ?? ""}`;
  const key = `${page}:${inputs ? idOf(inputs) : ""}:${pieces?.join(",") ?? ""}`;
  return useAsync(async () => {
    if (!asks) return [];
    const ids = placeDrainIds(inputs!, pieces);
    const names = ids.length ? new Map((await searchIndexOf(source)).waters.map((w) => [w.item, w.name] as const)) : null;
    return pagePlaceChips(inputs!, pieces, (id) => {
      const n = names?.get(id);
      if (n === undefined) throw new Error(`place chips: the water ${id} a part drains to is not in the search index`);
      return n;
    });
  }, key, true, page);
}

/** (T387) `pageSubjectOf`, held by its key: a new object only when the page's subject changes. */
export function usePageSubject(inputs: RegsInputs | null): PageSubject | null {
  const s = pageSubjectOf(inputs);
  const key = pageSubjectKey(s);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the subject's identity is its key
  return useMemo(() => s, [key]);
}

/**
 * The store's inputs for a target on THE ONE DAY (`mapDay`, the Shell's; null = today, read at call time and never
 * stored, so "today" follows midnight). A new day or target is a new key: a slower answer for the old one never
 * overwrites the new one (useAsync).
 */
export function useRegulations(store: RegsStore | null, target: RegsTarget | null, mapDay: Date | null,
                               load: LoadRegsInputs = loadRegsInputs): Async<RegsInputs | null> {
  const d = regsDay(mapDay);
  const key = `regs:${store ? idOf(store) : ""}:${target ? regsTargetKey(target) : ""}:${isoDay(d.day, d.calendarYear)}`;
  // (T286) THE PAGES ALREADY READ, per release and day: the store's answers are fixed for a release, so a tap's inputs
  // are asked once (`askOnce`, the most recent `ANSWER_CAP` kept per store) and a water opened again is drawn in the
  // very render it is opened — no read, no loading frame
  const fresh = load === loadRegsInputs;
  return useAsync(async () => (store && target
    ? (fresh && !oneByOne() ? askOnce(store, key, () => load(store, target, d.day, d.weekday, d.calendarYear), Infinity)
      : load(store, target, d.day, d.weekday, d.calendarYear))
    : null), key, !!store && !!target, undefined,
    () => (store && target && fresh && !oneByOne() ? peekAnswer<RegsInputs>(store, key, Infinity) : null));
}

/**
 * The page for those inputs (core `buildRegsPage`, T21): a `who` change rebuilds from the same inputs, no reload. Every
 * screen uses this; nobody calls buildRegsPage in a component.
 */
export function useRegsPage(inputs: RegsInputs | null, who: Who, today: Day, downstream: string | null = null,
                            names: ReadonlyMap<number, string> | null = null,
                            places: PartPlaces | null = null): RegsPage | null {
  // (T53) `downstream`: an unnamed reach's named water down its flow — the header's label slot (core `downstreamLabel`);
  // (T517) `names`: the parts as the water's map names them (`useMapEntries`) — the header's and the Parts sheet's;
  // (T1140) `places`: whether another part has other rules — the header's line to the parts (`useMapEntries`)
  const units = useUnits();   // (T1458) Imperial: every legal number with its imperial figure in brackets
  return useMemo(() => {
    if (!inputs) return null;
    const t = openProbe.on() ? performance.now() : 0;
    const page = buildRegsPage(inputs, { today, who, downstream, names, places, units });
    if (t) openProbe.span("build", performance.now() - t);
    return page;
  },
    [inputs, who, today.month, today.day, downstream, names, places, units]);
}

// ── (T286) the waters on screen, read before they are tapped ─────────────────────────────────────────────────────────────

/** How long the map must stay still before its waters are read (a pan that goes on cancels it). */
export const PREFETCH_IDLE_MS = 400;
/** At most this many waters per settle: the ones with the most sections on screen, the likeliest taps. */
export const PREFETCH_MAX = 8;

/**
 * (T286) THE PAGES OF THE WATERS ON SCREEN, read while the reader looks: when the map settles, the waters with the most
 * sections in view (`PREFETCH_MAX`) have their water sheet, target and inputs read into the same held answers a tap reads
 * (`useWater`, `useRegsTarget`, `useRegulations` — the keys are theirs), one water at a time, idle only: a move of the
 * map, or a new settle, stops it between waters. A tap on one of them then draws its page in the very first render.
 * Null: no release.
 */
export function useRegsPrefetch(loader: RegsLoader | null, source: Pick<WaterSource, "water">,
                                mapDay: Date | null): RegsPrefetch | null {
  const live = useRef({ gen: 0, timer: null as ReturnType<typeof setTimeout> | null });
  const day = useRef(mapDay);
  day.current = mapDay;
  useEffect(() => () => { live.current.gen += 1; if (live.current.timer) clearTimeout(live.current.timer); }, []);
  const cb = useCallback((ids: readonly (string | number)[]) => {
    if (!loader || oneByOne()) return;
    const l = live.current, gen = ++l.gen;
    if (l.timer) clearTimeout(l.timer);
    l.timer = setTimeout(() => { void prefetchPages(loader, source, ids.map(Number), day.current, () => l.gen !== gen).catch(() => {}); },
                         PREFETCH_IDLE_MS);
  }, [loader, source]);
  /** A tap: what is still to read waits (the tap's own reads go first through the one SQLite queue). */
  const stop = useCallback(() => { const l = live.current; l.gen += 1; if (l.timer) clearTimeout(l.timer); }, []);
  return useMemo(() => (loader ? { onVisible: cb, stop } : null), [loader, cb, stop]);
}

/** (T286) `useRegsPrefetch`'s handle: the map's `onVisible`, and `stop` (a tap). */
export interface RegsPrefetch { onVisible(sids: readonly (string | number)[]): void; stop(): void }

async function prefetchPages(loader: RegsLoader, source: Pick<WaterSource, "water">, sids: readonly number[],
                             mapDay: Date | null, stale: () => boolean): Promise<void> {
  const store = await loadRegsStore(loader);
  if (stale()) return;
  const owner = await itemsOfSections(store, sids);
  const by = new Map<string, { n: number; sid: number }>();
  for (const [sid, item] of owner) { const b = by.get(item); if (b) b.n += 1; else by.set(item, { n: 1, sid }); }
  const d = regsDay(mapDay);
  const top = [...by].sort((a, b) => b[1].n - a[1].n).slice(0, PREFETCH_MAX);
  const t0 = clockNow();
  let done = 0;
  for (const [item, { sid }] of top) {
    if (stale()) break;
    await askOnce(source, `water-item:${item}`, () => source.water(item as ItemId), Infinity);
    const tKey = `regs-target:${idOf(store)}:${item}:${sid}`;
    const target = await askOnce(store, tKey, () => targetFor(store, item, sid), Infinity);
    const key = `regs:${idOf(store)}:${regsTargetKey(target)}:${isoDay(d.day, d.calendarYear)}`;
    await askOnce(store, key, () => loadRegsInputs(store, target, d.day, d.weekday, d.calendarYear), Infinity);
    done += 1;
  }
  // the test bed's open probe: what the settle read
  if (openProbe.on()) console.log(`[prefetch] ${done}/${top.length} waters of ${sids.length} sections in ${clockNow() - t0} ms`);
}

// ── the one day ──────────────────────────────────────────────────────────────────────────────────────────────────────

const sameDate = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const isoDay = (d: Day, year: number) =>
  `${year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;

/**
 * The Shell's `mapDay` (Date | null; null = today) as the core's day: the LOCAL calendar date, its real weekday (core's
 * calendar, `tapDay`), its year (which names every weekday of the strip), today's date, and whether it is today.
 */
export function regsDay(mapDay: Date | null, now: Date = bcNow()):
  { day: Day; weekday: Weekday; calendarYear: number; today: Day; isToday: boolean } {
  const d = mapDay ?? now;
  const day = { month: d.getMonth() + 1, day: d.getDate() };
  return { day, weekday: tapDay(day, d.getFullYear()).weekday, calendarYear: d.getFullYear(),
           today: { month: now.getMonth() + 1, day: now.getDate(), year: now.getFullYear() }, isToday: sameDate(d, now) };
}

/** A core day (+ its year) back to the Shell's `mapDay`: today → null (so "Today" follows midnight), else local noon. */
export function mapDayOf(day: Day, calendarYear: number, now: Date = bcNow()): Date | null {
  const d = new Date(calendarYear, day.month - 1, day.day, 12);
  return sameDate(d, now) ? null : d;
}

// ── who is fishing ───────────────────────────────────────────────────────────────────────────────────────────────────

/** The default angler: a B.C. resident, 16 or older (decisions.md, "Showing the rules"). */
export const DEFAULT_WHO: Who = Object.freeze({ age: "adult", residency: "resident" });

let who: Who = DEFAULT_WHO;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** Set who is fishing, for every mounted reader (in memory, for the session: D8). */
export function setAnglerProfile(next: Who): void {
  if (next.age === who.age && next.residency === who.residency) return;
  who = Object.freeze({ age: next.age, residency: next.residency });
  for (const f of [...listeners]) f();
}

/** Who is fishing, shared by every mount, and its setter. No storage (D8 default). */
export function useAnglerProfile(): readonly [Who, (who: Who) => void] {
  return [useSyncExternalStore(subscribe, () => who, () => who), setAnglerProfile] as const;
}

/**
 * (T367, owner 2026-11-04: "in condition like regs add the extent text too … and land use notes … just like regs") A
 * WATER'S OTHER VIEWS SAY WHERE AND WHAT LAND, AS ITS REGULATIONS PAGE DOES: the part's place label (core `headerOf`'s,
 * "Mouth → Vedder Crossing Bridge"; an unnamed reach's "Tributary of …") and the page's access notices (the banner and
 * the gentle note, `useAccessNotices` with the same page) — read through the same store, target and inputs the
 * Regulations view asks, so both answer alike.
 */
export function useWaterPlace(loader: ReleaseLoader | null, source: Pick<WaterSource, "traceToGauge" | "waterFor">,
                              item: ItemId | null, section: SectionId | null,
                              /** (T517) the parts as the water's map names them (`useMapEntries`) */
                              names: ReadonlyMap<number, string> | null = null,
                              /** (T1140) whether another part has other rules (`useMapEntries`): the head's line to the parts */
                              places: PartPlaces | null = null,
                              /** (T1358) the map's entries (`useMapEntries`): which row the tags are */
                              joins: Pick<MapEntries, "pieces"> | null = null) {
  const store = useRegsStore(loader);
  const found = useRegsTarget(store.value ?? null, item, section);
  const inputs = useRegulations(store.value ?? null, found.value ?? null, null);
  const down = useDownstreamWater(source, item, section);
  const inp = inputs.value ?? null;
  const units = useUnits();   // (T2016) "100 m (328 ft) downstream", as the Regulations page's head
  const head = useMemo(() => (inp ? imperialDeep(headerOf(inp, { today: regsDay(null).today, status: "unknown",
                                                    downstream: down.value?.name ?? null, names, places }), units) : null),
                       [inp, down.value?.name, names, places, units]);
  const place = head?.place ?? null;
  // (T1140) the head's line to the list of parts, as the Regulations view says it
  const others = head?.others ?? null;
  // (T387) the page's subject — its part, never the tap — so this view's notices are its Regulations page's
  const subject = usePageSubject(inp);
  const access = useAccessNotices(loader, store.value ?? null, subject, joins);
  // (T508) SETTLED: the place label and the notices are what they will be (or cannot be read) — what a held pane waits
  // for. A disabled read stays "loading" for good, so each step's own "nothing to ask" is read as settled too.
  const failed = store.state === "failed" || found.state === "failed" || inputs.state === "failed" || access.state === "failed";
  const noTarget = !!store.value && found.state === "ready" && !found.value;
  const settled = !loader || failed || noTarget
    || (inputs.state === "ready" && (subject === null || access.state === "ready") && (item !== null || section === null || down.state !== "loading"));
  return { place, others, access: access.value ?? NO_ACCESS_DRAW, settled };
}
