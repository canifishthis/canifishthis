/**
 * (T1925) A TAPPED LINK THAT DID NOT OPEN. The phone app asks the site which water a link names, and on a weak line no answer came: the
 * app stood on the home map and said nothing. The app's `onAppLink` hands a `LinkFail` for it; this keeps it while it is on screen, asks
 * again by itself, and lets it go once the reader has moved on (a link must not take them away from the page they opened since).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { RETRY_WAITS_MS } from "./askAgain";
import { frontInterval } from "./frontTimer";
import { useNet } from "./net";
import type { Route } from "./route";

export interface LinkFail {
  /** ask the site again: resolves once it is known whether the link opened. Null: asking again cannot open it */
  readonly again: (() => Promise<void>) | null;
  /** (T2126) the water the link names is gone: the bar says that (`WATER_GONE_WORDS.title`) */
  readonly gone?: true;
  /** the reader shut it or moved on: the link is not opened any more */
  drop(): void;
}

/** The failure on screen (null: none) and the two ears the app wires: `onFail` to `onAppLink`, `onRoute` to the Shell. */
export function useLinkFail(onRoute: (r: Route) => void): { fail: LinkFail | null; onFail: (f: LinkFail | null) => void; onRoute: (r: Route) => void } {
  const [fail, setFail] = useState<LinkFail | null>(null);
  const now = useRef<{ fail: LinkFail | null; at: Route | null }>({ fail: null, at: null });
  const route = useRef<Route | null>(null);
  const onFail = useCallback((f: LinkFail | null) => { now.current = { fail: f, at: route.current }; setFail(f); }, []);
  const heard = useCallback((r: Route) => {
    route.current = r;
    onRoute(r);
    const { fail: f, at } = now.current;
    // the first screen of a cold start is where the reader is, not a move
    if (f && at === null) now.current = { fail: f, at: r };
    else if (f && at !== r) f.drop();
  }, [onRoute]);
  return { fail, onFail, onRoute: heard };
}

/**
 * The failure's own tries: `press` for the button (null: no button), and by itself after `RETRY_WAITS_MS` with the app in front, and at
 * once when the device comes back online. One try at a time; `busy` while one runs that the reader asked for.
 */
export function useLinkRetry(fail: LinkFail | null): { press: (() => void) | null; busy: boolean } {
  const { mode } = useNet();
  const again = fail?.again ?? null;
  const [tried, setTried] = useState(0);
  const [busy, setBusy] = useState(false);
  const running = useRef<object | null>(null);
  const wasOffline = useRef(mode.offline);
  const go = useCallback((asked: boolean) => {
    if (!again) return;
    if (asked) setBusy(true);
    if (running.current === again) return;
    running.current = again;
    void again().finally(() => {
      if (running.current !== again) return;
      running.current = null;
      setBusy(false);
      setTried((n) => n + 1);
    });
  }, [again]);
  useEffect(() => { running.current = null; setBusy(false); setTried(0); }, [again]);
  useEffect(() => {
    const back = wasOffline.current && !mode.offline;
    wasOffline.current = mode.offline;
    if (back) go(false);
  }, [mode.offline, go]);
  useEffect(() => {
    if (!again || mode.offline) return;
    return frontInterval(() => go(false), RETRY_WAITS_MS[Math.min(tried, RETRY_WAITS_MS.length - 1)]!);
  }, [again, mode.offline, tried, go]);
  return { press: again ? () => go(true) : null, busy };
}
