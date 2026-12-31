/**
 * (T303) MY LOCATION on the browse map: the state behind the rail's button.
 *
 * ASKS ONLY ON THE TAP. Nothing here reads a position until the reader presses the button (`locate.here()` is what may
 * raise the platform's prompt, as for "At my location"). Presses step through three states:
 *   off → on (the dot and its accuracy circle, the map centred on you)
 *   on → following (the map keeps you in view)
 *   following → on (stop following; the dot stays)
 * A refusal or no fix leaves it off with a line saying how to turn location on; the button stays usable to retry.
 * Foreground only, and nothing leaves the device: the fix goes to the map and nowhere else.
 *
 * (T384, owner 2026-11-04: "when we open the app default should be the persons current location") AND ON THE OPEN
 * (`useOpenAtMe`): an app opened with no start link goes to the reader by the SAME path a press takes (`open()`: the dot
 * on, the map centred — at `OPEN_ZOOM`, a town and its waters, not a press's street scale). Permission already given:
 * at once. Never asked: asked once on the first open (kept in `LocationAskStore`, written before the ask) — the map is
 * drawn at today's default meanwhile, never held for it. Refused, no fix, offline: the default stays, and the press's
 * line says why (a refused permission is the environment's: shown, never reported — core failure.ts).
 *
 * (T864) FAR FROM B.C. (`nearBC`: Toronto, London, the far side of the date line, a broken GPS's 0,0) a fix is not used:
 * no dot, no centring (the camera would be pinned against `CAMERA_BOUNDS` over a blank screen) — the map stays where it
 * is, on B.C., and the notice says so once (`MY_LOCATION.far`), per press, or per open for the open's centring. While the
 * dot is on, a far reading from the watch (a GPS glitch) is dropped and the dot stays at the last good one.
 *
 * (T1957) A ROUGH FIX (over `ROUGH_FIX_M`: a phone's first answer indoors is a cell tower's, kilometres off) is shown as
 * one: the map goes out until its whole circle shows, and a line says how far. When the watch then finds a much better
 * place, the map goes there too, as long as it still stands where the rough one put it (`mapAt`): once the reader, a
 * search or a water has moved it, only the dot moves.
 *
 * (T2009) THE OPEN'S FIRST PLACE may come late (indoors, a weak signal), after the reader has begun. Then it does not take the map from
 * them either: moved, or left for a search or a water (`away`), it stays, and only the dot is shown. A press still centres.
 *
 * (T2020, Dawson 2026-12-25 on isbug-r92-here-3: "We should make this cleaner both seem like bad options ") THE PHONE LOSES ITS PLACE (a canyon, a
 * roof): its next reading is a cell tower's, kilometres off, and the map went there. As long as that reading says no more than "somewhere round the
 * last sure place" (`stillRound`) the map and the dot stay there, the dot grey, with a line that says since when. The next good reading ends it. (T1910) Only once
 * rough readings have come for `LOST_AFTER_MS` with no good one between. A
 * rough reading further off means the reader has moved: it is shown as one, and a map that follows goes out to its whole circle.
 *
 * (T2029, Dawson 2026-12-26 on isbug-r109-less-1: "An old place shows in grey, with the time.") NO READING AT ALL: in a valley with no cell tower the
 * phone says nothing, and the dot of the morning stood there in blue. A place not heard of for `OLD_PLACE_MS` is grey from the moment the app
 * comes back or the button is pressed, the phone is asked again, and the same line stands if it has not answered after `ANSWER_MS`. Silence
 * while the app is in use is no sign: a reader who stands still sends no readings either.
 *
 * (T2029, isbug-r109-less-6: "The next tap asks the phone again, and no old place shows.") THE PHONE TAKES THE PERMISSION BACK (an iPhone's "Allow
 * Once", Location switched off): the dot goes, its line stays, and the next press asks as the first did.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { onAppActive } from "./today";
import { isLocationSettingsOff, isRoughFix, LOST_AFTER_MS, lostPlaceLine, MY_LOCATION, nearBC, now, reportFailure, reportOnce, roughFixZoom, roughPlaceLine, stillRound, type LatLon } from "@app/core";
import type { Locate } from "./mapRail";
import type { Route } from "./route";

/** (T384) The zoom the open's centre goes to: a town and the waters around it (HOME is 10; a press goes to 15). */
export const OPEN_ZOOM = 12;

/** a press's zoom: street scale (`@app/map` `meCamera` goes to it when it is asked for none) */
const PRESS_ZOOM = 15;

/** (T2029) a place not heard of for this long may be somewhere else by now: "a few minutes" */
export const OLD_PLACE_MS = 3 * 60_000;
/** (T2029) the phone's time to answer before the line stands: a phone with a signal answers within it, and nothing need be said */
export const ANSWER_MS = 3_000;

/** `old`: (T2020) the last place the phone was sure of; what it says now is only somewhere round it. The dot is grey. */
export type Fix = LatLon & { accuracy?: number; old?: boolean };

/** (T1957) The zoom to centre a fix at: the one asked for, or further out so a rough fix's whole circle shows. */
const zoomFor = (f: Fix, asked: number | null): number | null => {
  const whole = roughFixZoom(f);
  return whole === null ? asked : Math.min(whole, asked ?? PRESS_ZOOM);
};

/** (T1957) Does the map still stand where this centring put it? To a hundredth of a zoom, and to 2 px of its place. */
const stillAt = (map: MapAt, c: { fix: Fix; zoom: number }): boolean => {
  const px = (512 * 2 ** c.zoom) / 360;
  return Math.abs(map.zoom - c.zoom) < 0.01 && Math.abs(map.lat - c.fix.lat) * px * 1.6 < 2 && Math.abs(map.lon - c.fix.lon) * px < 2;
};
/** where the map is: its middle and zoom */
export type MapAt = LatLon & { zoom: number };

export interface MyLocation {
  /** the dot is shown */
  on: boolean;
  following: boolean;
  /** the last fix: both maps draw the dot and its circle from it, and centre / follow on it */
  fix: Fix | null;
  /** counts up each time the map should centre on `fix` */
  centre: number;
  /** (T1681) the last `centre` a map carried out, kept here so a map made again (back from Spots or More) does not take it as new */
  centred: { current: number };
  /** (T384) the zoom that centre goes to; null: a press's (street scale, or nearer if the map is already) */
  zoom: number | null;
  /** a line when location was refused or not found, else null */
  notice: string | null;
  /** waiting on the platform (the prompt, the first fix) */
  busy: boolean;
  press(): void;
  /** (T384) the open's centre: as a press from off, at `OPEN_ZOOM`; a refusal or no fix is said as a press's is. (T2120) Ends when the phone has
   *  answered, or the reader has gone on without an answer (a browser's question can be left standing). */
  open(): Promise<void>;
  /**
   * (T982) the open's ask was dismissed or refused, so the map offers "Show my location" (a card; `MY_LOCATION.offer`)
   * instead of staying silently at the default. Cleared by a press or once the dot is on.
   */
  offered: boolean;
  /** (T982) put the offer up (`useOpenAtMe`, when the open could not centre on the reader) */
  offer(): void;
  /** the reader moved the map by hand: following stops (the dot stays), and a better fix no longer moves the map (T1957) */
  release(): void;
  dismiss(): void;
}

export const refusedLine = (e: unknown): string =>
  e instanceof Error && /refused|denied|permission/i.test(e.message) ? MY_LOCATION.denied
  : typeof e === "object" && e !== null && (e as { code?: number }).code === 1 ? MY_LOCATION.denied
  : MY_LOCATION.noFix;

/** `mapAt`: where the browse map is now (T1957); absent, the map is never moved by a better fix. `away`: a search or a water is over it (T2009). */
export function useMyLocation(locate: Locate | null, mapAt?: () => MapAt, away = false): MyLocation | null {
  const [fix, setFix] = useState<Fix | null>(null);
  const [on, setOn] = useState(false);
  const [following, setFollowing] = useState(false);
  const [centre, setCentre] = useState(0);
  const centred = useRef(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [offered, setOffered] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; stop.current?.(); }, []);

  /** (T1957) the rough fix the map was last centred on, how it was asked for, and the line said of it; null once a good one is had */
  const rough = useRef<{ fix: Fix; zoom: number; asked: number | null; line: string | null; from: MapAt | null; byHand: boolean } | null>(null);
  const whereNow = useRef(mapAt);
  whereNow.current = mapAt;
  /** (T2009) the reader has the map since the open asked: a finger on it, a search, a water */
  const taken = useRef(false);
  const awayNow = useRef(away);
  awayNow.current = away;
  /** (T2009) the button pressed while the open still waits for its place: then it is that press that is answered */
  const pressed = useRef(false);
  const goneOn = useRef(() => {});
  const take = useCallback(() => { taken.current = true; goneOn.current(); if (rough.current) rough.current.byHand = true; }, []);
  useEffect(() => { if (away) take(); }, [away, take]);

  /** centre on `f`: at the zoom asked for, or out to its whole circle, with the line that says how far */
  const centreOn = (f: Fix, asked: number | null) => {
    const z = zoomFor(f, asked), line = lost.current ?? roughPlaceLine(f.accuracy);
    rough.current = isRoughFix(f.accuracy) ? { fix: f, zoom: z!, asked, line, from: whereNow.current?.() ?? null, byHand: false } : null;
    setZoom(z); setCentre((n) => n + 1); setNotice(line);
  };
  /** (T1957) a reading of the watch after a rough centring: a much better one takes the line away, and the map with it */
  const better = (f: Fix) => {
    const was = rough.current;
    // (T2009) no longer rough is much better too: from 150 m to 80 m the line goes
    if (!was || f.accuracy === undefined || (isRoughFix(f.accuracy) && f.accuracy > was.fix.accuracy! / 2)) return;
    const map = whereNow.current?.();
    // a map tells its place at rest only: one still told where the centring found it is on its way there
    const onItsWay = map && was.from && map.lat === was.from.lat && map.lon === was.from.lon && map.zoom === was.from.zoom;
    if (map && !was.byHand && (onItsWay || stillAt(map, was))) { centreOn(f, was.asked); return; }
    // the map was moved since: the dot alone moves, and the line about the old place goes (one put up since stays)
    const line = roughPlaceLine(f.accuracy);
    rough.current = line === null ? null : { ...was, fix: f, line };
    setNotice((n) => (n !== null && n === was.line ? line : n));
  };

  /** (T2020) the last reading that was not rough, and when; the line about it while the phone is not sure */
  const sure = useRef<{ fix: Fix; at: number } | null>(null);
  const lost = useRef<string | null>(null);
  /** (T1910) the first of the rough readings since the last sure one; 0: the place was in doubt already, so the next one is enough */
  const roughSince = useRef<number | null>(null), losing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const calm = () => { clearTimeout(losing.current); roughSince.current = null; };
  const lose = () => {
    const s = sure.current;
    if (!alive.current || !s || lost.current !== null) return;
    lost.current = lostPlaceLine(s.at);
    setFix({ ...s.fix, old: true }); setNotice(lost.current);
  };
  /** (T2029) when the phone last said anything of where it is; the line that waits for its answer; the press that asked again */
  const heardAt = useRef(0), waiting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), asking = useRef(0);
  const answered = () => { clearTimeout(waiting.current); if (asking.current) { asking.current = 0; setBusy(false); } };
  const followingNow = useRef(following);
  followingNow.current = following;
  const heard = (f: Fix) => {
    heardAt.current = now(); answered();
    const s = sure.current;
    if (s && stillRound(s.fix, f)) {
      if (lost.current !== null) return;
      // a phone lying still may say it once and then nothing: the time is up without another reading too
      if (roughSince.current === null) { roughSince.current = now(); losing.current = setTimeout(lose, LOST_AFTER_MS); }
      if (now() - roughSince.current >= LOST_AFTER_MS) lose();
      return;
    }
    const was = lost.current;
    lost.current = null; calm();
    if (was !== null) setNotice((n) => (n === was ? null : n));
    setFix(f);
    if (!isRoughFix(f.accuracy)) sure.current = { fix: f, at: now() };
    else if (s) { sure.current = null; if (followingNow.current) { centreOn(f, null); return; } }
    better(f);
  };

  const unwatch = () => { stop.current?.(); stop.current = null; };
  /** (T2029) the phone refuses: no dot, no old place, the line; the next press asks from the start */
  const end = (line: string) => {
    answered(); unwatch();
    sure.current = null; lost.current = null; rough.current = null; calm();
    setOn(false); setFollowing(false); setFix(null); setNotice(line);
  };
  /** what a refusal says, null for any other failure */
  const refusal = (e: unknown): string | null =>
    isLocationSettingsOff(e) ? MY_LOCATION.noFix : refusedLine(e) === MY_LOCATION.denied ? MY_LOCATION.denied : null;
  const watchNow = () => {
    unwatch();
    stop.current = locate?.watch?.((f) => { if (alive.current && nearBC(f)) heard(f); },
                                   // a missed reading while following is not worth a line (the dot stays at the last one); a refusal, or
                                   // Location switched off (T1093), is said in the existing lines; any other failure is reported, once (W46)
                                   (e) => {
                                     if (!alive.current) return;
                                     const line = refusal(e);
                                     if (line !== null) end(line); else reportOnce("location-watch", e);
                                   }) ?? null;
  };

  /** (T2029) the dot is of a place not heard of for a while */
  const isOld = () => on && fix !== null && now() - heardAt.current >= OLD_PLACE_MS;
  /** grey at once; the line when the phone has had its time to answer */
  const doubt = (): Fix => {
    const old = { ...fix!, old: true }, line = lost.current ?? lostPlaceLine(sure.current?.at ?? heardAt.current);
    setFix(old); calm(); roughSince.current = 0;
    clearTimeout(waiting.current);
    waiting.current = setTimeout(() => { if (alive.current) { lost.current = line; setNotice(line); } }, ANSWER_MS);
    return old;
  };
  /** a press on an old place: the map goes there, grey, and the phone is asked as from off (it may raise the prompt) */
  const askAgain = () => {
    setFollowing(true); centreOn(doubt(), null);
    const mine = asking.current = now();
    setBusy(true);
    locate!.here({ ask: true }).then((f) => {
      if (!alive.current || asking.current !== mine) return;
      if (!nearBC(f)) { end(MY_LOCATION.far); return; }
      heard(f); watchNow();
    }, (e) => {
      if (!alive.current || asking.current !== mine) return;
      const line = refusal(e);
      if (line !== null) { end(line); return; }
      // no place found: the old one stays, grey, and its line says so (a failure that is not the phone's is reported, W46)
      asking.current = 0; setBusy(false); reportOnce("location-ask", e);
    });
  };
  // the app comes back: a watch begun anew always says where the phone is, one that went on says nothing to a reader who stands still
  const back = useRef(() => {});
  back.current = () => { if (isOld() && !asking.current) { doubt(); watchNow(); } };
  useEffect(() => { const off = onAppActive(() => back.current()); return () => { off(); clearTimeout(waiting.current); clearTimeout(losing.current); }; }, []);

  /** off → on: read the fix (the platform may ask), centre on it at `z` (null: a press's zoom), then keep the dot moving */
  const start = async (z: number | null): Promise<void> => {
    if (!locate) return;
    setBusy(true);
    const from = whereNow.current?.() ?? null;
    taken.current = awayNow.current; pressed.current = z !== OPEN_ZOOM;
    const onward = new Promise<void>((go) => { goneOn.current = go; });
    const answer = locate.here({ ask: z !== OPEN_ZOOM }).then((f) => {
      if (!alive.current) return;
      // (T864) nowhere this app can show: said, and nothing moves (the dot stays off, the button can try again)
      if (!nearBC(f)) { setOn(false); setFollowing(false); setBusy(false); setNotice(MY_LOCATION.far); return; }
      heardAt.current = now();
      sure.current = isRoughFix(f.accuracy) ? null : { fix: f, at: now() }; lost.current = null; calm();
      setFix(f); setOn(true); setBusy(false);
      const map = whereNow.current?.() ?? null;
      const theirs = taken.current || (from !== null && map !== null && !stillAt(map, { fix: from, zoom: from.zoom }));
      if (pressed.current) centreOn(f, null); else if (!theirs) centreOn(f, z);
      watchNow(); // (T308) the dot keeps moving with every fix while shown, following or not
    }, (e) => {
      if (!alive.current) return;
      setOn(false); setBusy(false); setNotice(refusedLine(e));
      // (T982) the open's own ask came to nothing (dismissed, refused, no fix): offered again, not left at the default in silence
      if (z === OPEN_ZOOM) setOffered(true);
    });
    await Promise.race([answer, onward]);
  };

  const press = useCallback(() => {
    if (!locate) return;
    if (busy) { pressed.current = true; return; }
    setNotice(null); setOffered(false);
    if (isOld()) { askAgain(); return; }
    if (on && !following) { setFollowing(true); if (fix) centreOn(fix, null); return; }
    if (on && following) { setFollowing(false); return; }
    void start(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locate, busy, on, following, fix]);

  const open = useCallback(async () => {
    if (!locate || busy || on) return;
    await start(OPEN_ZOOM);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locate, busy, on]);

  const offer = useCallback(() => setOffered(true), []);
  const release = useCallback(() => { setFollowing(false); take(); }, [take]);
  const dismiss = useCallback(() => setNotice(null), []);
  return locate ? { on, following, fix, centre, centred, zoom, notice, busy, offered: offered && !on, offer, press, open, release, dismiss } : null;
}

/** (T384) Where "asked on the first open" is kept (`@app/data` `openLocationAskStore`): "asked", or nothing yet. */
export interface LocationAskStore { read(): string | null; write(text: string): void }
const ASKED = "asked";

/**
 * (T384) Does this open go to the reader? Only a plain open: no start link took the app somewhere (a water, a place, an
 * open spot, a capture), and no camera held from before (Android recreating the activity puts the map back where it
 * was). `initial` is the route the app opens on (absent: the Map tab).
 */
export function opensAtMe(initial: Route | undefined, arrive: unknown, heldCamera: boolean): boolean {
  if (arrive || heldCamera) return false;
  if (!initial) return true;
  return initial.mode === "browse" && initial.spot === null && initial.adding === null && !initial.search;
}

/**
 * (T384) THE OPEN AT MY LOCATION: once, when `ready` (nothing else is up first — the first-run notice), if `opens`.
 * Granted: `me.open()`. Not yet asked and never asked on an open before: the store says so first, then `me.open()` (the
 * platform's prompt; if that ask is dismissed or refused, `me.open()` puts the offer up). (T982) Refused for good, or
 * asked on an earlier open and still not granted: today's default, WITH the offer ("Show my location", `me.offered`) so
 * the map is never silently somewhere else. No location here (no `locate`): nothing.
 * No store: never asks by itself (a test, a tool); a permission already given still centres.
 * (T2120) Returns `asks`: the platform's question is still to come (the tour's last card says so; false once asked, or if it never will be);
 * and `up`: from `ready` until it is known that nothing is asked, or the question is answered. What else opens by itself waits for that
 * (`shell/usePopups.ts`), or the phone's question stands over it.
 */
export function useOpenAtMe(me: MyLocation | null, locate: Locate | null, store: LocationAskStore | null,
                            opens: boolean, ready: boolean): { asks: boolean; up: boolean } {
  const done = useRef(false);
  const meNow = useRef(me);
  meNow.current = me;
  const [asks, setAsks] = useState(false);
  const [phase, setPhase] = useState<"due" | "up" | "over">("due");
  useEffect(() => {
    if (done.current || ready || !opens || !locate || !store || store.read() === ASKED) return;
    let live = true;
    locate.permission().then((p) => { if (live) setAsks(p === "prompt"); }, reportFailure);
    return () => { live = false; };
  }, [ready, opens, locate, store]);
  useEffect(() => {
    if (done.current || !ready) return;
    done.current = true;
    setAsks(false);
    if (!opens || !locate || !meNow.current) return;
    setPhase("up");
    // not cancelled by a later render: asked once, answered once (the hook's own `alive` guards an unmounted map)
    locate.permission().then(async (p) => {
      if (p === "granted") { void meNow.current?.open(); return; }
      if (p === "denied" || (p === "prompt" && store?.read() === ASKED)) { meNow.current?.offer(); return; }
      if (p !== "prompt" || !store) return;
      store.write(ASKED);
      await meNow.current?.open();
    }).catch(reportFailure).finally(() => setPhase("over"));
  }, [ready, opens, locate, store]);
  return { asks, up: opens && locate !== null && me !== null && (phase === "up" || (ready && phase === "due")) };
}
