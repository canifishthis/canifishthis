/**
 * (T2151) TEMP'S COLOURS AND THE SECTION LABELS THAT LAND AFTER THEM. A look is written to the layers (`useStyleJson.ts`). Labels (feature-state)
 * that land after such a write can leave the river LINES they are on in the colours of the look BEFORE it, for good, until the map is moved to new
 * tiles: a wrong temperature. Seen on Android and iPhone with Mapbox 11.33.0, and not cured by 11.34.1 (Mac, 2026-12-30). Rivers with no label are
 * right. Writing the colours once more repairs it: with that 10 of 10 right on Android, without it 2 of 2 wrong. So:
 *
 *   `again`     the colours are written again once labels have landed (`labelled`): `AGAIN_MS` after the last of a burst, at the latest
 *               `AGAIN_GAP_MS` after its first, and never sooner than `AGAIN_GAP_MS` after the last time. A map being moved labels
 *               each new tile, and each writing paints every tile anew. No burst is left out: the last one always has its writing.
 *   the wait    the labels asked for while the look is being taken in are held (`handle.ts`) and sent in order when the map has drawn it, so
 *               that they land in one burst. The end is the first `onMapIdle` after the writes were answered; one within `STALE_IDLE_MS`
 *               of the answer was under way before the map had begun. A map being moved, or one waiting for a satellite picture, says no
 *               idle: the labels go `LOOK_WAIT_MS` after the answer anyway. A style loaded whole drops every feature-state, and the
 *               shell sends them all again: what waits is dropped.
 *
 * (T2214) `again` IS FOR TEMP AND FOR A CONDITIONS MAP THAT GREYS ALL BUT A FEW RIVERS (`MapProps.focus`): on an iPhone rivers that should be grey came back in
 * colour on another day, whose labels follow its look, in 2 of 9 tries (Mac, 2027-01-02).
 * THE WAIT IS ONLY FOR TEMP (`opensTemp`): every other switch was seen right on the Mac, and a wait there would show the start of the app and each first visit
 * grey for longer.
 */
import { tabProbe } from "../tabProbe";

export const LOOK_WAIT_MS = 2000;
/** and where the writes themselves are not answered */
export const UNANSWERED_MS = 4000;
export const STALE_IDLE_MS = 50;
/** no more labels for this long: the colours are written again */
export const AGAIN_MS = 300;
/** and at most once in this long, also while labels go on landing */
export const AGAIN_GAP_MS = 1000;

export class LookWait {
  /** who waits, in the order they came; null while no look is being taken in */
  private queue: ((send: boolean) => void)[] | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** the writes were answered `STALE_IDLE_MS` ago or more: an idle now is of the new look */
  private trusted = false;
  private settling: ReturnType<typeof setTimeout> | undefined;

  /** labels have landed that are not written over yet: when they pause, and at the latest */
  private pause: ReturnType<typeof setTimeout> | undefined;
  private latest: ReturnType<typeof setTimeout> | undefined;
  /** runs for `AGAIN_GAP_MS` after each writing; one that is due meanwhile (`owed`) is made at its end */
  private gap: ReturnType<typeof setTimeout> | undefined;
  private owed = false;
  private write: (() => void) | null = null;

  /** `on`, `onAgain`: the lab's switches, asked at each look and each burst of labels */
  constructor(private readonly on: () => boolean = () => true, private readonly onAgain: () => boolean = () => true) {}

  /** Writes the colours again; null while the map wears a look that needs none. */
  set again(write: (() => void) | null) {
    this.write = write;
    if (!write) this.settled();
  }
  /** Section labels were set or taken off, one or a burst. */
  labelled(): void {
    if (!this.write || !this.onAgain()) return;
    const due = (): void => { this.settled(); if (this.gap === undefined) this.writeAgain(); else this.owed = true; };
    clearTimeout(this.pause);
    this.pause = setTimeout(due, AGAIN_MS);
    this.latest ??= setTimeout(due, AGAIN_GAP_MS);
  }
  private writeAgain(): void {
    this.owed = false;
    this.gap = setTimeout(() => { this.gap = undefined; if (this.owed) this.writeAgain(); }, AGAIN_GAP_MS);
    this.write?.();
  }
  /** no label waits to be written over */
  private settled(): void {
    clearTimeout(this.pause);
    clearTimeout(this.latest);
    this.latest = undefined;
    this.owed = false;
  }

  /** A look is being written. One written while another is waited for: the wait begins again, for what was held too. */
  writing(): void {
    if (!this.on()) return;
    this.queue ??= [];
    this.clear();
    this.limit(UNANSWERED_MS);
  }
  /** The newest look's writes are in the map's style. */
  written(): void {
    if (!this.queue) return;
    this.clear();
    this.limit(LOOK_WAIT_MS);
    this.settling = setTimeout(() => { this.trusted = true; }, STALE_IDLE_MS);
  }
  /** The map has drawn all it has, and nothing on it moves. */
  idle(): void { if (this.trusted) this.end(true); }
  /** Temp was left before the map had drawn it: the next look's labels go at once. */
  left(): void { this.end(true); }
  /** A style came in whole (or the map went away): what waits is not sent. */
  drop(): void { this.end(false); }
  /** A look is being taken in: ask for your `turn` before you write feature-state. */
  get waits(): boolean { return this.queue !== null; }
  /** Says true when it is time to send, false when it is not to be sent any more. */
  turn(): Promise<boolean> { return new Promise((r) => { if (this.queue) this.queue.push(r); else r(true); }); }

  private limit(ms: number): void {
    this.timer = setTimeout(() => { tabProbe.ev("labels sent before the map had drawn Temp", { ms, n: this.queue?.length ?? 0 }); this.end(true); }, ms);
  }
  private clear(): void {
    clearTimeout(this.timer);
    clearTimeout(this.settling);
    this.trusted = false;
  }
  private end(send: boolean): void {
    this.clear();
    const q = this.queue ?? [];
    this.queue = null;
    for (const go of q) go(send);
  }
}
