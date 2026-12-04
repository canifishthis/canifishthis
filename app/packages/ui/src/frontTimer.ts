import { now } from "@app/core";
import { appAtFront, onAppActive, onAppInactive } from "./today";

/**
 * (T1402) A REPEATING TIMER THAT RUNS ONLY WHILE THE APP IS AT THE FRONT. Android ends a background app that keeps using
 * the CPU (production kind `2dc5e89461ea7cdd`: "EXCESSIVE CPU USAGE … limit=2", 7.25 s in a 5-minute check), and the
 * shared UI's polls kept fetching and recomputing there. The shell's word (`appBecameInactive` / `appBecameActive`, from
 * `useResumed`: AppState on the phone, the page's visibility on the web) stops it and starts it again. A beat that fell
 * due while away fires once at the return, then every `ms` from there; one not yet due fires when it is due.
 *
 * Shared UI code repeats work only through this: a bare `setInterval` keeps running in the background.
 * Returns the stop.
 */
export function frontInterval(fn: () => void, ms: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = now();
  const pause = () => { clearTimeout(timer); timer = undefined; };
  // armed before `fn` runs, so a beat that throws does not end the timer
  const arm = (wait: number) => {
    pause();
    timer = setTimeout(() => { arm(ms); last = now(); fn(); }, wait);
  };
  const back = () => {
    const due = last + ms - now();
    if (due > 0) { arm(due); return; }
    arm(ms);
    last = now();
    fn();
  };
  const offActive = onAppActive(back);
  const offInactive = onAppInactive(pause);
  if (appAtFront()) arm(ms);
  return () => { pause(); offActive(); offInactive(); };
}
