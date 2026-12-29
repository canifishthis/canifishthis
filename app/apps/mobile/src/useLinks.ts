/**
 * THE APP'S LINKS (T1795, moved out of App.tsx as they were): the web's start link, a tapped link, a tapped notification and the place a restart
 * for an update left. What each opens is one `ask` for the Shell (`@app/ui` openAsk.ts); what a link says over the app is one line, until shut.
 */
import { useCallback, useEffect, useState } from "react";
import type { ReleaseLoader } from "@app/data/release";
import type { WaterSource } from "@app/data";
import { askOfAlert, loadRegsStore, reportFailure, setAnglerProfile, START_NOTICE_WORDS, startNeedsRelease, startNoticeLine, tapArrived, useLinkFail, type AppLinkOpen, type NumberedAsk,
         type Route, type StartLink } from "@app/ui";
import { onAppLink } from "./appLink";
import { applyAppLink, numbered, shownNotice } from "./appLinkOpen";
import { onTap } from "./notify";
import { resolveStart } from "./startLink";
import { routeLinks } from "./systemBack";

export interface LinksIn {
  /** the web's start link, read once at the start of the page; null on the phone and on a plain visit */
  readonly startLink: StartLink | null;
  /** the open release; null until it is */
  readonly data: { readonly loader: ReleaseLoader; readonly source: WaterSource } | null;
  readonly setTheme: (t: "light" | "dark") => void;
  /** (T1330) this launch is the app's own restart: it kept a note */
  readonly resumed: boolean;
  /** the place that note holds, given once: a remount (an Android configuration change) gets none */
  readonly takeResume: () => AppLinkOpen | null;
  /** keeps the place on screen; asked at every move */
  readonly onRoute: (r: Route) => void;
  /** (T200) a stocking alert was opened: the Facts page's list may be older than what it told */
  readonly onStockingAlert: () => void;
}

export function useLinks({ startLink, data, setTheme, resumed, takeResume, onRoute, onStockingAlert }: LinksIn) {
  // (T234, T1794) what a tapped notification or link opens, handed to the Shell's one reader
  const [ask, setAsk] = useState<NumberedAsk | null>(null);
  useEffect(() => onTap((d) => { if (d.kind === "stocking") onStockingAlert(); const a = askOfAlert(d); if (a) { tapArrived(); setAsk(numbered(a)); } }), []);

  const [shut, setShut] = useState(false);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [dayNotice, setDayNotice] = useState<string | null>(null);   // (T1674) the link's day was past the regulations' last one
  // (T1658) a dam or bridge picked in search that could not be found on its water: said in the same line
  const [placeNote, setPlaceNote] = useState<string | null>(null);

  // (T1925) a link that did not open is said over the map, with Try again, until it opens or the reader moves on
  const linkFail = useLinkFail(onRoute);

  // (T625) a tapped share link (Android App Links) opens its water on the view the link names; (T605) a region page's `/?fit=` opens the map
  // framed on its box; (T1035) the link's `theme` is applied as the web's start link's is; (T1038) its day, horizon, page start, angler and
  // `whole` as the web's start link hands them; a past day is said
  useEffect(() => {
    const open = (o: AppLinkOpen) => applyAppLink(o, { setTheme, setAsk, setWho: setAnglerProfile,
                                                       setNotice: (l) => { setLinkNotice(l); setDayNotice(null); setShut(false); } });
    const stop = onAppLink(open, { resumed, onFail: linkFail.onFail });
    // (T1330) the place the restart left from (the resume note): opened once, through the same link path
    const o = takeResume();
    if (o) open(o);
    return stop;
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once per screen made

  // (T369) THE START LINK, resolved in the release now open (web-only: `./startLink` `resolveStart`: a place → the section of the
  // stream that spans it → its water and part HERE; a water of one part named alone → that part) before the Shell
  // opens on it, so the first frame drawn is the resolved one; and the address bar makes its places from the same
  // release (`routeLinks`). `undefined`: not resolved yet
  const [start, setStart] = useState<StartLink | null | undefined>(() => (startNeedsRelease(startLink) ? undefined : startLink));
  useEffect(() => {
    if (!data) return;
    let live = true;
    // the regs store opens when the address first needs a place (a water on screen), never on a first paint of the map
    routeLinks(() => loadRegsStore(data.loader), data.loader);
    if (startLink && startNeedsRelease(startLink)) {
      const link = startLink;
      loadRegsStore(data.loader).then((st) => resolveStart(link, st, data.loader, data.source))
        .then((l) => { if (live) setStart(l); },
              // (T369 D9) a place that could not be READ (offline, a failed fetch) is said as that, never "not on this map"
              (e: unknown) => { reportFailure(e); if (live) setStart({ ...link, place: null, tap: null, notice: link.place ? "place-unread" : link.notice }); });
    }
    return () => { live = false; };
  }, [data]);   // eslint-disable-line react-hooks/exhaustive-deps -- the start link is read once

  return {
    ask, start,
    /** (T1925) the link that did not open, null when none; and the Shell's `onRoute`, which lets it go */
    fail: linkFail.fail, onRoute: linkFail.onRoute,
    /** (T1038) the one line over the app: a phone link's notice is said in the web's start notice's place, in the same words */
    notice: shownNotice(placeNote ?? startNoticeLine(start ?? null), linkNotice, shut, dayNotice),
    shutNotice: useCallback(() => setShut(true), []),
    /** (T1658) null: the note goes */
    showPlaceNote: useCallback((l: string | null) => { setPlaceNote(l); if (l) setShut(false); }, []),
    /** (T1698) a link's place that is not on this map, or could not be read */
    sayLinkNotice: useCallback((l: string) => { setLinkNotice(l); setShut(false); }, []),
    /** (T1674) a link's day after the regulations' last one opened as today */
    sayDayOutside: useCallback(() => { setDayNotice(START_NOTICE_WORDS["day-outside"]); setShut(false); }, []),
  };
}
