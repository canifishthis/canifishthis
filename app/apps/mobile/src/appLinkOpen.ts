/**
 * (T1034, T1035) WHAT A TAPPED LINK DOES IN THE APP, split out of App.tsx so it is testable: its theme is applied (session
 * only, as the web start link's `theme=` is: never saved), and its water goes to the Shell as an open request carrying the
 * part and view the link names. A link's `fit` box is a request of its own.
 *
 * (T1038) and what the web's start link hands the Shell at a page's start, handed here through the same request: the day
 * (the Shell's one day; null today), the Conditions horizon (absent: Now), the Regulations page's start (tab, sheet,
 * scroll) and `whole`; its angler is the session's profile, set as the web's start sets it (`setAnglerProfile`, D8); a
 * day gone by opens as today and says so with the web's own words.
 */
import type { Horizon, SharedSpot, WaterView, Who } from "@app/core";
import type { NotifyData } from "@app/data";
import { START_NOTICE_WORDS, type AppLinkOpen, type RegsStart } from "@app/ui";

export interface OpenRequest {
  item: string | null; n: number; view?: WaterView; part?: number | null;
  fit?: readonly [number, number, number, number];
  /** (T1698) a place on a stream (`blk`, `m`): it says the part; `item` null: an unnamed reach. `resumed`: the app's own note asked */
  place?: { readonly blk: number; readonly m: number };
  resumed?: boolean;
  /** (T1194) a gauge's own page (`/?gauge=<station>`): the Conditions map with that page over it */
  gauge?: string;
  /** (T1516) a water's Conditions link names a gauge: the card's picker opens on it, when the water lists it */
  pick?: string;
  /** (T1698) the gauge of a tapped flow alert that was set on `item` */
  rang?: string;
  /** (T1038) the day it opens on (null: today); absent: the day is left as it is (a notification's tap) */
  day?: Date | null;
  /** (T1038) the Conditions horizon it opens on; absent: left as it is */
  horizon?: Horizon;
  /** (T1038) where the water's Regulations page starts; absent: as any open */
  regs?: RegsStart;
  /** (T1038) the water's Map framed on the whole water */
  whole?: boolean;
  /** (T1140) a plain link (no view, part or page start): a water of several parts opens on its Map, the list of parts open */
  plain?: boolean;
  /** (T1038) no water, no box: the map (a `/?date=` link), on the request's day and horizon */
  home?: boolean;
  /** (T1572) a shared spot's link: the spot to ask about, or null when the link could not be read. Key absent: not a spot link. */
  spot?: SharedSpot | null;
}
export interface AppLinkDeps {
  setTheme: (t: "light" | "dark") => void;
  setOpenRequest: (f: () => OpenRequest) => void;
  /** (T1038) the session's angler (`@app/ui` `setAnglerProfile`) */
  setWho: (w: Who) => void;
  /** (T1038) the line the start says (the web's `start-notice`), null: none */
  setNotice: (line: string | null) => void;
}

/**
 * (T1694) THE NUMBER OF AN ASK (a tapped link, a tapped notification), never used twice while the app's code runs: the
 * Shell opens only a number past the last one it opened, and Android can make the screens again (a new text size) with
 * the code still running, so a count kept by the screen began at 1 again and the next tap opened nothing.
 */
let asks = 0;
export const nextAsk = (): number => ++asks;

/**
 * (T1698) A TAPPED FLOW ALERT OPENS THE GAUGE THAT RANG: its water's Conditions at the section the gauge stands on, with the
 * gauge chosen (`rang`; the opener looks the section up), and an alert made from the gauge list, which names no water, the
 * gauge's own page. The day and the horizon are left as they are.
 */
export const tapRequest = (d: Extract<NotifyData, { kind: "gauge" }>, n: number): OpenRequest =>
  d.item === null ? { item: null, gauge: d.station, n } : { item: d.item, rang: d.station, n };

/** (T200) A tapped stocked lake alert opens that lake's Facts; one that names several lakes opens the app alone (null). */
export const stockedRequest = (d: Extract<NotifyData, { kind: "stocking" }>, n: number): OpenRequest | null =>
  (d.item === null ? null : { item: d.item, view: "info", n });

export function applyAppLink(o: AppLinkOpen, d: AppLinkDeps): void {
  if ("item" in o && o.theme) d.setTheme(o.theme);
  if ("item" in o && o.who) d.setWho(o.who);
  const n = nextAsk();
  // (T1572) a shared spot asks its question over the screen the reader is on: no day, no water, no notice
  if ("spotLink" in o) { d.setOpenRequest(() => ({ item: null, spot: o.spotLink, n })); return; }
  d.setNotice(o.past ? START_NOTICE_WORDS["day-past"] : null);
  const days = { day: o.day, horizon: o.horizon ?? 0 };
  d.setOpenRequest(() => ("home" in o ? { item: null, home: true, ...days, n }
                          : "fit" in o ? { item: null, fit: o.fit, ...days, n }
                          : "gauge" in o ? { item: null, gauge: o.gauge, ...days, n }
                                      : { item: o.item, ...(o.place ? { place: o.place } : {}), ...(o.resumed ? { resumed: true } : {}), view: o.view, part: o.part, ...(o.pick ? { pick: o.pick } : {}), ...days, regs: o.regs ?? undefined,
                                          ...(o.whole ? { whole: true } : {}), ...(o.plain ? { plain: true } : {}), n }));
}

/** (T1038) The line over the app: the start's notice (the web's), else a phone link's; none once the reader shut it.
 *  (T1674) `day`: the link's day was outside the regulations, said after whichever of them is said (a link can name both a lost place and
 *  a late day). */
export const shownNotice = (start: string | null, link: string | null, shut: boolean, day: string | null = null): string | null =>
  shut ? null : [start ?? link, day].filter(Boolean).join(" ") || null;
