/**
 * (T2035, owner 2026-12-26) IS A SAVED SPOT'S WATER CLOSED TO ALL FISHING ON THE COMING DAYS, so that a closed day says "Closed" and is
 * never "Best" (`likeVisit.ts`). The answer is the Regulations page's own, for who is fishing: the page of each part on each day
 * (core `buildRegsPage`), with DFO's finfish closures (`finfishOfSections`). No rule is read here.
 *
 * A spot keeps its water, not its part (AGENTS 5), so every part it can be on is asked (`partsBySpot`):
 *   "closed"  every one of them is closed that day: the day says so;
 *   "partly"  some are closed and some open: nobody can say which one the spot is on, so the day says nothing and is not marked best.
 *             (T2088) So does every day after the book's last day (`regsLapsedOn`): the old book does not judge it;
 *   a note    (T2088) no part is open to this angler, and one is closed to some anglers, them among these (`barredOf`): not marked best, and
 *             the Rules page's own note of those closures stands over the days, never "Closed": a visitor with a guide, or an adult with a
 *             child, may still fish. The day's value is that note.
 * A part closed all year is asked only when it is the nearest to the spot (`nearestPart`, an estimate) or no other part is there: a side
 * channel nobody may fish on any day would else take the mark from the whole river for good.
 * A part with no rules in the book (tidal, outside B.C.) is never known to be closed: near one, no other part's closure is said of the spot.
 * (T2215) An in-season notice in force that day on such a part is the Province's words, never read as an answer: the day is "partly", so it is
 * not marked best. So is every day the book does not close while the notices are not read, or were read too long ago (`noticesRead`).
 *
 * (T2098, owner 2026-12-28 "B: Rules + today") AND IS IT OPEN TODAY (`spotTodayAt`): the line under the spot's name, from the same page.
 * It counts game fish and salmon together, and is said only when every part near the spot has the same answer:
 *   "closed"  DFO closes the part to all fishing, or the book closes it and every salmon there is closed too;
 *   "open"    the page says open to this angler, with nothing on it that says otherwise of the place: no closure on a part no map draws,
 *             no closure of one side of the river, none at some hours of the day (noon to midnight: `closedAtDayHours`), no land nobody
 *             may enter, no in-season notice, and DFO's closures read in time. One kind may still be closed.
 *   null      anything else: open for one kind and not known for the other, tidal, out of date, a read that failed.
 * A split lake's areas are waters of their own here, and the pin can stand by the edge of two: the other areas in reach are asked too.
 */
import { barredOf, buildRegsPage, closedAtDayHours, closedGate, closesAtNoon, dfoGap, dfoReadAt, finfishOfSections, inSeasonGap, inSeasonOldAt, isEnvironment, joinInSeason, likeDays, makePlace, now as clockNow, nearestPart,
         oneBarred, partsBySpot, regsLapsedOn, reportFailure, salmonCard, settle, SPOT_REACH_KM, type CaveatVM, type InSeasonChange, type Who } from "@app/core";
import type { ReleaseLoader } from "@app/data/release";
import { loadRegsInputs, outsideBc, type RegsStore } from "@app/data/regs";
import type { LineReads } from "@app/data/regs/place";
import type { Spot } from "@app/data/spots";
import { useContext, useMemo } from "react";
import { useAskAgain, useRetried } from "./askAgain";
import { answerFor, askedFor, useAsync } from "./async";
import { useFeedVersion } from "./feedVersion";
import { InSeasonContext, noticeParts, useReleaseLines, type InSeasonNow } from "./inseason";
import { FINFISH_FEED_MS, idOf, loadRegsStore, onDevice, pageSalmon, regsDay, useAnglerProfile, type SalmonLoader } from "./regs";
import { partShape } from "./searchPart";
import { useBcToday } from "./today";

/** The days (YYYY-MM-DD) that are not known to be open to this angler on every part the spot can be on. */
export type ClosedDays = ReadonlyMap<string, "closed" | "partly" | CaveatVM>;
/** `"none"`: there are no rules to ask (no water kept with the spot, or no release). `"unknown"`: not read yet, or the read failed. */
export type SpotRules = ClosedDays | "none" | "unknown";

type SpotPlace = Pick<Spot, "lat" | "lon"> & { readonly item: string };
type Lines = Pick<LineReads, "hasLines" | "sectionLine">;

/** The in-season notices are here and recent enough to say that there is none: never "Open today", nor a best day, without them. */
const noticesRead = (season: InSeasonNow): boolean => inSeasonGap(season) === null && !season.failure && inSeasonOldAt(season, clockNow()) === null;

/** DFO's files for a part: the live feed's, or this device's when there is no signal or the feed is slow, as the Regulations page's
 *  (`FINFISH_FEED_MS`; the hook asks again when the feed lands). Null: the release ships none. */
async function salmonOf(loader: SalmonLoader, store: RegsStore, page: Parameters<typeof pageSalmon>[2]) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<"slow">((ok) => { timer = setTimeout(() => ok("slow"), FINFISH_FEED_MS); });
  const live = pageSalmon(loader, store, page).catch((e: unknown) => { if (!isEnvironment(e)) reportFailure(e); return "failed" as const; });
  const got = await Promise.race([live, slow]);
  clearTimeout(timer);
  return typeof got === "string" ? pageSalmon(onDevice(loader), store, page) : got;
}

/** The parts of its water the spot can be on, and which of them is the nearest; null: the release has no rules for the water. */
async function partsAt(store: RegsStore, spot: SpotPlace) {
  const ord = await store.itemOrd(spot.item);
  if (ord === null) return null;
  const parts = await store.parts(ord);
  if (!parts.some((p) => p.akey !== null)) return null;
  const nav = await store.navRows(ord), shapes = parts.map((p) => partShape(nav, spot.item, p.partIx));
  return { ord, parts, shapes, reach: partsBySpot(spot, shapes.map((s) => s.box)), nearest: nearestPart(spot, SPOT_REACH_KM, shapes) };
}

/**
 * (T2098) WHERE A SPOT'S RULES OPEN WHEN ONLY PARTS WITH NO RULES IN THE BOOK REACH IT, as a tap on the map there does: on the tidal part
 * nearest to it, and beyond the border nowhere ("outside"). Null: a part with rules reaches it, and the nearest of those opens (`searchPartOf`).
 */
export async function spotOffBook(store: RegsStore, spot: SpotPlace): Promise<{ readonly part: number } | "outside" | null> {
  const at = await partsAt(store, spot);
  if (!at || at.reach.some((i) => at.parts[i]!.akey !== null)) return null;
  if (at.reach.every((i) => outsideBc(at.parts[i]!))) return "outside";
  const tidal = at.reach.filter((i) => at.parts[i]!.tidal), near = nearestPart(spot, SPOT_REACH_KM, tidal.map((i) => at.shapes[i]!));
  return near === null ? null : { part: at.parts[tidal[near]!]!.partIx };
}

/** (T2098) Whether the spot stands on water outside B.C., where nothing opens: no Rules button. Not known yet, or a read that failed: no. */
export function useSpotOutside(loader: ReleaseLoader | null, spot: Pick<Spot, "item" | "lat" | "lon">): boolean {
  const key = `spotOutside:${loader ? idOf(loader) : ""}:${spot.item}:${spot.lat},${spot.lon}`;
  const read = answerFor(useAsync(askedFor(key, async () => (await spotOffBook(await loadRegsStore(loader!), { item: spot.item!, lat: spot.lat, lon: spot.lon })) === "outside"),
    key, !!loader && !!spot.item), key);
  return read.state === "ready" && read.value;
}

/** (T2098) Every part the spot may stand on, for the line of today: its own water's, and those of the same lake's other areas (`siblingOrds`)
 *  that reach it. The coming days (`closedDaysAt`) ask its own water alone. */
async function placesAt(store: RegsStore, spot: SpotPlace) {
  const own = await partsAt(store, spot);
  if (!own) return [];
  const all = own.parts.map((part, i) => ({ item: spot.item, ord: own.ord, part, of: own.parts.length, box: own.shapes[i]!.box }));
  for (const ord of await store.siblingOrds(own.ord)) {
    if (ord === own.ord) continue;
    const { id: item } = await store.item(ord), parts = await store.parts(ord), nav = await store.navRows(ord);
    all.push(...parts.map((part) => ({ item, ord, part, of: parts.length, box: partShape(nav, item, part.partIx).box })));
  }
  const near = partsBySpot(spot, all.map((p) => p.box));
  return all.filter((_, i) => own.reach.includes(i) || near.includes(i));
}

/** (T2215) The in-season notices in force on `item`, by day (YYYY-MM-DD); null: not known (`noticesRead`). */
export type NoticedDays = ReadonlyMap<string, readonly InSeasonChange[]> | null;
export function noticedDays(season: InSeasonNow, item: string, dates: readonly string[]): NoticedDays {
  if (!noticesRead(season)) return null;
  const { data } = season;
  return new Map(data ? dates.map((date) => [date, joinInSeason(data.feed, data.links, date).matched.filter((c) => c.phase === "in force" && c.waters?.[item])]) : []);
}

export async function closedDaysAt(loader: SalmonLoader, store: RegsStore, spot: SpotPlace, dates: readonly string[], who: Who,
                                   /** the book's last day (`regulations.valid_until`); null: the release states none */ validUntil: string | null,
                                   /** and the release's lines the notices are placed on */ notices: NoticedDays, lines: Lines): Promise<SpotRules> {
  const at = await partsAt(store, spot);
  if (!at) return "none";
  const { ord, parts, reach, nearest } = at;
  const fished = reach.filter((i) => i === nearest || !parts[i]!.facts?.closed_all_year);
  const near = (fished.length ? fished : reach).map((i) => parts[i]!);
  // a notice that cannot be placed is on every part, and the book's closures are still said
  const place = (c: InSeasonChange) => noticeParts(store, lines, c, spot.item).catch((e: unknown) => { if (!isEnvironment(e)) reportFailure(e); return null; });
  const placed = new Map(await Promise.all([...new Map([...notices?.values() ?? []].flat().map((c) => [c.id, c])).values()]
    .map(async (c) => [c.id, await place(c)] as const)));
  /** open by the book and DFO, and no notice covers the part (a tidal one is not always named by `noticeParts`: any notice may be on it) */
  const unlessNoticed = (p: (typeof parts)[number], date: string) =>
    !notices || notices.get(date)?.some(({ id }) => p.akey === null || (placed.get(id)?.includes(p.partIx) ?? true)) ? "partly" as const : "open" as const;
  const shut = await Promise.all(near.map(async (p) => {
    if (p.akey === null) return dates.map((date) => (outsideBc(p) ? "open" as const : unlessNoticed(p, date)));
    const target = { kind: "part", item: spot.item, partIx: p.partIx } as const;
    const dfo = await salmonOf(loader, store, { subject: { kind: "part", item: spot.item, ord, partIx: p.partIx, parts: parts.length }, akey: p.akey });
    return Promise.all(dates.map(async (date) => {
      if (regsLapsedOn(validUntil, date)) return "partly";
      const on = new Date(`${date}T12:00:00`), { day, weekday, calendarYear } = regsDay(on);
      const inputs = await loadRegsInputs(store, target, day, weekday, calendarYear);
      if (buildRegsPage(inputs, { today: day, who }).status === "closed" || (!!dfo && finfishOfSections(dfo.f, dfo.sids, on).finfish.length > 0)) return "closed";
      return barredOf(settle(inputs, makePlace(inputs)), who) ?? unlessNoticed(p, date);
    }));
  }));
  return new Map(dates.flatMap((date, i) => {
    const said = shut.map((s) => s[i]);
    if (said.every((x) => x === "open")) return [];
    const notes = said.flatMap((x) => (typeof x === "object" ? [x] : []));
    return [[date, said.some((x) => x === "open" || x === "partly") ? "partly" : oneBarred(notes) ?? "closed"] as const];
  }));
}

/** The rules of the open spot's coming days; asked again when DFO's feed or a notice on the water changes, the day turns, or the device is
 *  back online. `season`: handed over, as the Shell asks this above `InSeasonContext`. */
export function useSpotRules(loader: ReleaseLoader | null, spot: Spot | null, season: InSeasonNow): SpotRules {
  const [who] = useAnglerProfile();
  const today = useBcToday(), dfo = useFeedVersion("dfo"), ask = useAskAgain(), lines = useReleaseLines(loader);
  const item = spot?.item ?? null, asks = !!loader && !!spot && item !== null && spot.visits.length > 0, known = noticesRead(season);
  const notices = useMemo(() => (asks ? noticedDays(season, item, likeDays(clockNow())) : null), [asks, season.data, known, item, today]);   // eslint-disable-line react-hooks/exhaustive-deps -- `known` is all it reads of the rest
  // the notices are part of the question: a day read before a closure came is never shown after it
  const noticed = notices && JSON.stringify([...notices].map(([, on]) => on.map((c) => [c.id, c.waters![item!]])));
  const key = `spotRules:${loader ? idOf(loader) : ""}:${spot?.id ?? ""}:${item ?? ""}:${spot?.lat},${spot?.lon}:${who.age}:${who.residency}:${today.toDateString()}:${noticed}`;
  const read = answerFor(useAsync(askedFor(key, async () =>
    closedDaysAt(loader!, await loadRegsStore(loader!), { item: item!, lat: spot!.lat, lon: spot!.lon }, likeDays(clockNow()), who,
      loader!.manifest?.regulations?.valid_until ?? null, notices, lines!)),
    `${key}#${dfo}:${ask.n}`, asks, key), key);
  useRetried(ask, read.state, key);
  return useMemo(() => (!asks ? "none" : read.state === "ready" ? read.value : "unknown"), [asks, read]);
}

/** What the spot page's line says of today; null: nothing. */
export type SpotToday = "open" | "noon" | "closed" | null;
type TodayLoader = SalmonLoader & Pick<ReleaseLoader, "accessTags">;

export async function spotTodayAt(loader: TodayLoader, store: RegsStore, spot: SpotPlace, date: string, who: Who, validUntil: string | null,
                                  /** the in-season notices in force today, and the release's lines they are placed on */
                                  notices: readonly InSeasonChange[], lines: Lines): Promise<SpotToday> {
  if (regsLapsedOn(validUntil, date)) return null;
  const places = await placesAt(store, spot);
  // a notice is the Province's words, never read as an answer: a part it covers has none (null: it covers them all)
  const noticed = new Map(await Promise.all([...new Set(places.map((p) => p.item))].map(async (item) =>
    [item, await Promise.all(notices.filter((c) => c.waters?.[item]).map((c) => noticeParts(store, lines, c, item)))] as const)));
  const on = new Date(`${date}T12:00:00`), { day, weekday, calendarYear } = regsDay(on);
  const said = await Promise.all(places.map(async ({ item, ord, of, part: { akey, partIx } }): Promise<SpotToday> => {
    if (akey === null || noticed.get(item)!.some((n) => n === null || n.includes(partIx))) return null;
    const dfo = await salmonOf(loader, store, { subject: { kind: "part", item, ord, partIx, parts: of }, akey });
    const readAt = dfo && dfoReadAt(dfo.f, dfo.sids);   // undefined: a feed this app cannot use, so the release's own file stands in
    if (!dfo || !readAt || dfoGap({ missing: false, readAt, now: clockNow() })) return null;
    if (finfishOfSections(dfo.f, dfo.sids, on).finfish.length > 0) return "closed";
    const inputs = await loadRegsInputs(store, { kind: "part", item, partIx }, day, weekday, calendarYear);
    const page = buildRegsPage(inputs, { today: day, who }), settled = settle(inputs, makePlace(inputs));
    if (page.status === "closed") {
      const salmon = salmonCard(dfo.f, { sids: dfo.sids, item }, on, on);
      return salmon.year.bars.every((b) => b.today === "closed") && !salmon.caveat && !salmon.side && !salmon.issues.length ? "closed" : null;
    }
    if (page.status !== "open" || barredOf(settled, who) || settled.side.some(closedGate) || page.keep.caveats.some((c) => c.kind === "partclosed" && c.hot)) return null;
    const noon = closesAtNoon(inputs);
    if (!noon && closedAtDayHours(inputs)) return null;
    return (await loader.accessTags())?.part(ord, [partIx]).tags.some((t) => t.tier === "no_access") ? null : noon ? "noon" : "open";
  }));
  return said.length > 0 && said.every((x) => x === said[0]) ? said[0]! : null;
}

/** The open spot's line of today; `"reading"`: not known yet. Asked again as `useSpotRules` is, and when an in-season notice comes or goes. */
export function useSpotToday(loader: ReleaseLoader | null, spot: Pick<Spot, "id" | "item" | "lat" | "lon">): SpotToday | "reading" {
  const [who] = useAnglerProfile();
  const today = useBcToday(), dfo = useFeedVersion("dfo"), ask = useAskAgain(), lines = useReleaseLines(loader);
  const season = useContext(InSeasonContext), gap = inSeasonGap(season);
  // (T2215) one still to come leaves today as it is
  const notices = useMemo(() => season.matched.filter((c) => c.phase === "in force"), [season.matched]);
  const noticed = useMemo(() => JSON.stringify(notices.map((c) => [c.id, c.waters])), [notices]);
  // (T2095) closures read too long ago: the Rules page warns, so no "Open today" here either
  const asks = !!loader && !!spot.item && noticesRead(season);
  const key = `spotToday:${loader ? idOf(loader) : ""}:${spot.id}:${spot.item}:${spot.lat},${spot.lon}:${who.age}:${who.residency}:${today.toDateString()}:${noticed}`;
  const read = answerFor(useAsync(askedFor(key, async () =>
    spotTodayAt(loader!, await loadRegsStore(loader!), { item: spot.item!, lat: spot.lat, lon: spot.lon }, likeDays(clockNow())[0]!, who,
      loader!.manifest?.regulations?.valid_until ?? null, notices, lines!)),
    `${key}#${dfo}:${ask.n}`, asks, key), key);
  useRetried(ask, read.state, key);
  return !asks ? (gap === "loading" ? "reading" : null) : read.state === "ready" ? read.value : read.state === "loading" ? "reading" : null;
}
