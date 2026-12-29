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
 */
import { barredOf, buildRegsPage, finfishOfSections, isEnvironment, likeDays, makePlace, now as clockNow, nearestPart, oneBarred, partsBySpot, regsLapsedOn,
         reportFailure, settle, SPOT_REACH_KM, type CaveatVM, type Who } from "@app/core";
import type { ReleaseLoader } from "@app/data/release";
import { loadRegsInputs, type RegsStore } from "@app/data/regs";
import type { Spot } from "@app/data/spots";
import { useMemo } from "react";
import { useAskAgain, useRetried } from "./askAgain";
import { answerFor, askedFor, useAsync } from "./async";
import { useFeedVersion } from "./feedVersion";
import { FINFISH_FEED_MS, idOf, loadRegsStore, onDevice, pageSalmon, regsDay, useAnglerProfile, type SalmonLoader } from "./regs";
import { partShape } from "./searchPart";
import { useBcToday } from "./today";

/** The days (YYYY-MM-DD) that are not known to be open to this angler on every part the spot can be on. */
export type ClosedDays = ReadonlyMap<string, "closed" | "partly" | CaveatVM>;
/** `"none"`: there are no rules to ask (no water kept with the spot, or no release). `"unknown"`: not read yet, or the read failed. */
export type SpotRules = ClosedDays | "none" | "unknown";

type SpotPlace = Pick<Spot, "lat" | "lon"> & { readonly item: string };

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

export async function closedDaysAt(loader: SalmonLoader, store: RegsStore, spot: SpotPlace, dates: readonly string[], who: Who,
                                   /** the book's last day (`regulations.valid_until`); null: the release states none */ validUntil: string | null): Promise<SpotRules> {
  const ord = await store.itemOrd(spot.item);
  if (ord === null) return "none";
  const parts = await store.parts(ord);
  if (!parts.some((p) => p.akey !== null)) return "none";
  const nav = await store.navRows(ord), shapes = parts.map((p) => partShape(nav, spot.item, p.partIx));
  const reach = partsBySpot(spot, shapes.map((s) => s.box)), nearest = nearestPart(spot, SPOT_REACH_KM, shapes);
  const fished = reach.filter((i) => i === nearest || !parts[i]!.facts?.closed_all_year);
  const near = (fished.length ? fished : reach).map((i) => parts[i]!);
  const shut = await Promise.all(near.map(async (p) => {
    if (p.akey === null) return dates.map(() => "open" as const);
    const target = { kind: "part", item: spot.item, partIx: p.partIx } as const;
    const dfo = await salmonOf(loader, store, { subject: { kind: "part", item: spot.item, ord, partIx: p.partIx, parts: parts.length }, akey: p.akey });
    return Promise.all(dates.map(async (date) => {
      if (regsLapsedOn(validUntil, date)) return "partly";
      const on = new Date(`${date}T12:00:00`), { day, weekday, calendarYear } = regsDay(on);
      const inputs = await loadRegsInputs(store, target, day, weekday, calendarYear);
      if (buildRegsPage(inputs, { today: day, who }).status === "closed" || (!!dfo && finfishOfSections(dfo.f, dfo.sids, on).finfish.length > 0)) return "closed";
      return barredOf(settle(inputs, makePlace(inputs)), who) ?? "open";
    }));
  }));
  return new Map(dates.flatMap((date, i) => {
    const said = shut.map((s) => s[i]);
    if (said.every((x) => x === "open")) return [];
    const notes = said.flatMap((x) => (typeof x === "object" ? [x] : []));
    return [[date, said.some((x) => x === "open" || x === "partly") ? "partly" : oneBarred(notes) ?? "closed"] as const];
  }));
}

/** The rules of the open spot's coming days; asked again when DFO's feed changes, the day turns, or the device is back online. */
export function useSpotRules(loader: ReleaseLoader | null, spot: Spot | null): SpotRules {
  const [who] = useAnglerProfile();
  const today = useBcToday(), dfo = useFeedVersion("dfo"), ask = useAskAgain();
  const asks = !!loader && !!spot?.item && spot.visits.length > 0;
  const key = `spotRules:${loader ? idOf(loader) : ""}:${spot?.id ?? ""}:${spot?.item ?? ""}:${spot?.lat},${spot?.lon}:${who.age}:${who.residency}:${today.toDateString()}`;
  const read = answerFor(useAsync(askedFor(key, async () =>
    closedDaysAt(loader!, await loadRegsStore(loader!), { item: spot!.item!, lat: spot!.lat, lon: spot!.lon }, likeDays(clockNow()), who,
      loader!.manifest?.regulations?.valid_until ?? null)),
    `${key}#${dfo}:${ask.n}`, asks, key), key);
  useRetried(ask, read.state, key);
  return useMemo(() => (!asks ? "none" : read.state === "ready" ? read.value : "unknown"), [asks, read]);
}
