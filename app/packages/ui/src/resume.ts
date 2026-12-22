/**
 * (T1330) THE RESUME NOTE. A downloaded data release is put in use by restarting the app (one fresh JS context), and the
 * reader comes back where they were: just before the restart the app writes ONE note — the water (its view and part), or
 * the gauge page, with the day and the Conditions horizon, in the shape a tapped link opens (`AppLinkOpen`) — and the
 * next launch reads it ONCE and opens it through the app's one link path (`apps/mobile` `applyAppLink`, one load path
 * per screen). The note also keeps the set that was in use (`before`): the next launch tells by it whether the restart
 * applied the release ("Updated to …", `@app/data/release` `bootSaid`) or went back to the set it had.
 *
 * (T1698) THE PART IS KEPT AS A PLACE on the river too (stream key and metres, as a shared link's), because the release the
 * restart applies may number the parts another way: the next launch opens the part that holds the place, or the whole water
 * when none does. The number alone is kept where a part has no place (a lake, a water of one part). A place that could not be
 * read ("unread") keeps no number either: the whole water opens on the Map, where its parts are listed, never another part's rules.
 *
 * Where it is kept is the platform's (`apps/mobile` `resumeNote.native.ts`: a file beside the settings; `.web.ts`:
 * the session's storage). A note that is there and does not read is REPORTED (`takeResumeNote`), never quietly dropped;
 * no note is an ordinary start.
 */
import { HORIZONS, WATER_VIEWS, reportFailure, type Horizon } from "@app/core";
import { isItemId, type Held, type StationId } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import type { AppLinkOpen } from "./appLink";
import { waterFrame, type Route } from "./route";
import type { AddressState } from "./startLink";

export interface ResumeNote {
  /** what was open, as a link opens it; null: nothing to reopen (the map with no day set, an unnamed reach, a spot) */
  readonly open: AppLinkOpen | null;
  /** the set in use when the restart was asked (null: none was open) */
  readonly before: Held | null;
  /** when the restart was asked (epoch ms): the Updates log's time from the ask to the new map */
  readonly at: number;
}

/** Where the platform keeps the note: `take` reads it and removes it (null: none); either throws when it cannot. */
export interface ResumeStore { take(): string | null; put(text: string): void }

/** The note for the route and address on screen (the Shell's last word, `onRoute` / `onAddress`). `place`: where on its river
 *  the open part is (`place.ts` `placeOf`, asked of the release in use), null when it needs none, "unread" when that could not be read. */
export function resumeNoteOf(route: Route | null, address: AddressState | null, before: Held | null, at: number,
                             where: StreamPlace | "unread" | null = null): ResumeNote {
  const days = { day: address?.day ?? null, past: false, horizon: address?.horizon ?? 0 };
  const frame = route ? waterFrame(route) : null;
  let open: AppLinkOpen | null = null;
  const place = where === "unread" ? null : where;
  if (frame?.item && where === "unread" && frame.part !== null) {
    open = { item: frame.item, view: "map", part: null, theme: null, ...days, regs: null, who: null, whole: true };
  } else if (frame?.item) {
    open = { item: frame.item, ...(place ? { place, resumed: true as const } : {}), view: frame.view, part: place ? null : frame.part, theme: null, ...days, regs: null, who: null,
             whole: !!frame.whole };
  } else if (route?.mode === "gauge") {
    open = { gauge: route.station, ...days };
  } else if (!frame && days.day !== null) {
    open = { home: true, ...days };
  }
  return { open, before, at };
}

/** The note as it is kept (the day as its ISO instant). */
export function resumeNoteText(n: ResumeNote): string {
  return JSON.stringify({ v: 1, ...n });
}

const bad = (why: string, text: string): Error => new Error(`resume note: ${why}: ${text.slice(0, 200)}`);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const strOrNull = (x: unknown) => x === null || x === undefined || typeof x === "string";
const isHorizon = (x: unknown): boolean => (HORIZONS as readonly unknown[]).includes(x);

/** Read a kept note; throws, naming what it found, on anything that is not one. */
export function readResumeNote(text: string): ResumeNote {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (e) { throw bad(`not JSON (${e instanceof Error ? e.message : String(e)})`, text); }
  if (!isObj(raw) || raw.v !== 1) throw bad("not a version 1 note", text);
  if (typeof raw.at !== "number" || !Number.isFinite(raw.at)) throw bad("no time it was written", text);
  const b = raw.before;
  if (b !== null && !(isObj(b) && isObj(b.files) && strOrNull(b.release) && strOrNull(b.basemap)))
    throw bad("`before` is not a set", text);
  const o = raw.open;
  if (o === null) return { open: null, before: b as Held | null, at: raw.at };
  if (!isObj(o)) throw bad("`open` is not a place", text);
  const day = o.day === null ? null : typeof o.day === "string" ? new Date(o.day) : undefined;
  if (day === undefined || (day !== null && Number.isNaN(day.getTime()))) throw bad("its day does not read", text);
  if (!isHorizon(o.horizon)) throw bad("its horizon does not read", text);
  const days = { day, past: false, horizon: o.horizon as Horizon };
  let open: AppLinkOpen;
  if (typeof o.item === "string") {
    if (!isItemId(o.item)) throw bad("its water is not an item id", text);
    if (!(WATER_VIEWS as readonly unknown[]).includes(o.view)) throw bad("its view does not read", text);
    if (!(o.part === null || (typeof o.part === "number" && Number.isInteger(o.part) && o.part >= 0)))
      throw bad("its part does not read", text);
    const at = o.place;
    if (at !== undefined && !(isObj(at) && Number.isInteger(at.blk) && Number.isInteger(at.m))) throw bad("its place does not read", text);
    open = { item: o.item, ...(at ? { place: { blk: at.blk as number, m: at.m as number }, resumed: true as const } : {}), view: o.view as (typeof WATER_VIEWS)[number], part: o.part, theme: null, ...days, regs: null,
             who: null, whole: o.whole === true };
  } else if (typeof o.gauge === "string" && o.gauge) {
    open = { gauge: o.gauge as StationId, ...days };
  } else if (o.home === true) {
    open = { home: true, ...days };
  } else throw bad("`open` names no water, gauge or map", text);
  return { open, before: b as Held | null, at: raw.at };
}

/**
 * The note kept from the restart before this launch, taken ONCE (the store removes it): null when there is none. A store
 * that cannot be read, or a note that does not read, is reported (W46) and this launch opens as any other.
 */
export function takeResumeNote(store: ResumeStore): ResumeNote | null {
  let text: string | null;
  try { text = store.take(); } catch (e) { reportFailure(e); return null; }
  if (text === null) return null;
  try { return readResumeNote(text); } catch (e) { reportFailure(e); return null; }
}
