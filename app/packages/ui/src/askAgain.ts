/**
 * (T1682) A FAILED READ, ASKED AGAIN: when the reader presses Try again, and by itself when the device comes back online. A read made
 * once when a tab opened stayed failed after a few seconds with no signal, until the page was reloaded.
 *
 * `n` goes in the read's key; the hook that reads tells `watch` whether it has failed, so nothing that has its answer is asked twice.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Async } from "./async";
import { frontInterval } from "./frontTimer";
import { useNet } from "./net";

export interface AskAgain { readonly n: number; readonly again: () => void; readonly watch: (failed: boolean) => void }

export function useAskAgain(): AskAgain {
  const { mode } = useNet();
  const [n, setN] = useState(0);
  const failed = useRef(false), wasOffline = useRef(mode.offline);
  const again = useCallback(() => setN((x) => x + 1), []);
  const watch = useCallback((f: boolean) => { failed.current = f; }, []);
  useEffect(() => {
    const back = wasOffline.current && !mode.offline;
    wasOffline.current = mode.offline;
    if (back && failed.current) again();
  }, [mode.offline, again]);
  return useMemo(() => ({ n, again, watch }), [n, again, watch]);
}

/** (T1748) The waits before a failed file is asked again by itself: quick at first, then every five minutes. */
export const RETRY_WAITS_MS: readonly number[] = [15_000, 30_000, 60_000, 120_000, 300_000];

/**
 * (T1748) A FILE THE SCREEN CANNOT DO WITHOUT ASKS AGAIN BY ITSELF. A phone on a weak line loses one file and never goes "offline", so
 * `useAskAgain`'s own cue never came and the map stayed without DFO's closures until a reload. After a failure `ask` is used again
 * after `RETRY_WAITS_MS`, only with the app in front and the device online (coming back online asks at once).
 *
 * Returns whether the answer is MISSING: true from the failure until an answer is in, also while it is being asked again, so what is
 * said about it does not come and go with every try.
 */
export function useRetried(ask: AskAgain, state: Async<unknown>["state"], /** what is asked: another one starts afresh */ of = ""): boolean {
  const { mode } = useNet();
  const failed = state === "failed", ready = state === "ready";
  ask.watch(failed);
  const tries = useRef(0);
  const [lost, setLost] = useState<string | null>(null);
  useEffect(() => { tries.current = 0; }, [ready, of]);
  useEffect(() => {
    if (ready) setLost(null);
    if (failed) setLost(of);
  }, [ready, failed, of]);
  const { again, n } = ask;
  useEffect(() => {
    if (!failed || mode.offline) return;
    return frontInterval(() => { tries.current += 1; again(); }, RETRY_WAITS_MS[Math.min(tries.current, RETRY_WAITS_MS.length - 1)]!);
  }, [failed, mode.offline, again, n, of]);   // `n`: a refresh stays failed while it is asked, so each try sets the next wait
  return failed || (lost === of && !ready);
}
