import { now as clockNow } from "@app/core";
import { HIGH_BPS } from "./policy";
/**
 * (T254) THE APP'S OWN NETWORK METER: bytes per second over the app's real downloads (release files, the synopsis), so
 * low-bandwidth mode follows the link the reader actually has — not what the platform claims (Chrome says "4g" on a
 * throttled line; a phone's "LTE" can be one bar).
 *
 * WIRE BYTES, NOT FILE BYTES: a release file is gzip on the wire and the browser may hand over the decoded body, three
 * times the size; the caller scales each chunk to the wire (`fetch.ts` `wireScale`) before it reaches the meter.
 *
 * THE RATE is the bytes that arrived in the last `WINDOW_MS`, over the time in that window when at least one download
 * was in flight (so idle time is not counted as slowness, and two downloads at once are one link, not two). A window
 * needs `MIN_BUSY_MS` of downloading to say anything; until then the last rate stands (null: never measured). A stall —
 * downloads in flight and nothing arriving — reads as a rate near nothing, which is what the reader is getting.
 *
 * (T1706) A SLOW SPELL ENDS. On a good line a file is in long before `MIN_BUSY_MS`, so a line that recovered was never
 * measured again and the app stayed in low mode for the whole visit. Two things end it: a window that moved `FAST_BYTES`
 * counts whatever its length (in under `MIN_BUSY_MS` only a line above `HIGH_BPS` can), and a rate is forgotten
 * `RATE_FRESH_MS` after it was measured (null again: the platform's word decides until the next download).
 */
export const WINDOW_MS = 8000;
export const MIN_BUSY_MS = 2000;
/** This many bytes in a window are a measurement however short it was: what the "good line" rate moves in `MIN_BUSY_MS`. */
export const FAST_BYTES = (HIGH_BPS * MIN_BUSY_MS) / 1000;
/** How long a measured rate stands with nothing measured since. */
export const RATE_FRESH_MS = 60_000;

export interface NetMeter {
  /** A download began; returns its handle. */
  start(): number;
  /** `wireBytes` more arrived on download `h`. */
  chunk(h: number, wireBytes: number): void;
  /** Download `h` ended (done, failed or cancelled). */
  end(h: number): void;
  /** The measured rate, bytes per second; null: never measured, or not for `RATE_FRESH_MS`. */
  bps(): number | null;
  /** Every change of the rate (at most once a second); returns the unsubscribe. */
  subscribe(on: () => void): () => void;
}

export function createNetMeter(o: { now?: () => number; notifyEveryMs?: number } = {}): NetMeter {
  const now = o.now ?? (() => clockNow());
  const every = o.notifyEveryMs ?? 1000;
  const open = new Set<number>();
  let next = 1;
  /** arrivals in the window: [time, bytes] */
  let arrivals: [number, number][] = [];
  /** busy intervals in the window: [from, to | null (still busy)] */
  let busy: [number, number | null][] = [];
  let last: number | null = null;
  let measuredAt = 0;
  let told = 0;
  const subs = new Set<() => void>();

  const trim = (t: number) => {
    const from = t - WINDOW_MS;
    arrivals = arrivals.filter(([at]) => at >= from);
    busy = busy.filter(([, to]) => to === null || to >= from);
  };
  const busyMs = (t: number) => {
    const from = t - WINDOW_MS;
    return busy.reduce((a, [s, e]) => a + Math.max(0, (e ?? t) - Math.max(s, from)), 0);
  };
  const measure = () => {
    const t = now();
    trim(t);
    const b = busyMs(t);
    const bytes = arrivals.reduce((a, [, n]) => a + n, 0);
    if (b >= MIN_BUSY_MS || (b > 0 && bytes >= FAST_BYTES)) { last = bytes / (b / 1000); measuredAt = t; }
    else if (t - measuredAt >= RATE_FRESH_MS) last = null;
    return last;
  };
  const tell = () => {
    const t = now();
    if (t - told < every) return;
    told = t;
    measure();
    subs.forEach((f) => f());
  };

  return {
    start() {
      const h = next++;
      if (!open.size) busy.push([now(), null]);
      open.add(h);
      return h;
    },
    chunk(h, wireBytes) {
      if (!open.has(h) || !(wireBytes > 0)) return;
      arrivals.push([now(), wireBytes]);
      tell();
    },
    end(h) {
      if (!open.delete(h)) return;
      if (!open.size) { const b = busy[busy.length - 1]; if (b && b[1] === null) b[1] = now(); }
      tell();
    },
    bps: measure,
    subscribe(on) { subs.add(on); return () => { subs.delete(on); }; },
  };
}
