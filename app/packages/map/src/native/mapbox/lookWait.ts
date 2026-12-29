/**
 * (T2149) SECTION LABELS WAIT WHILE A WRITTEN LOOK IS TAKEN IN. A look written to the layers (`useStyleJson.ts`) makes Mapbox rebuild
 * the tiles it holds for the new colours. Feature-state that lands meanwhile was seen to leave the river LINES in the last tab's colour,
 * on Android and iPhone, until the map was moved (Level, then Temp: 3 of 3; a switch that sends no label after the writes: 0 of 3).
 * So the atlas's feature-state calls (`handle.ts`) are held from the first write until the map has drawn the look, then sent in order.
 *
 *   the end     the first `onMapIdle` after the writes were answered. One that comes within `STALE_IDLE_MS` of the answer was under
 *               way before the map had begun: not trusted.
 *   the limit   a map being moved, or one waiting for a satellite picture, says no idle: after `LOOK_WAIT_MS` the labels go anyway.
 *   a load      a style loaded whole drops every feature-state, and the shell sends them all again: what waits is dropped.
 */
export const LOOK_WAIT_MS = 1000;
export const STALE_IDLE_MS = 50;

export class LookWait {
  /** who waits, in the order they came; null while no look is being taken in */
  private queue: ((send: boolean) => void)[] | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** the writes were answered `STALE_IDLE_MS` ago or more: an idle now is of the new look */
  private trusted = false;
  private settling: ReturnType<typeof setTimeout> | undefined;

  /** `on`: the lab's switch, asked at each look */
  constructor(private readonly on: () => boolean = () => true) {}

  /** A look is being written. One written while another is waited for: the wait begins again, for what was held too. */
  writing(): void {
    if (!this.on()) return;
    this.queue ??= [];
    this.clear();
    this.timer = setTimeout(() => this.end(true), LOOK_WAIT_MS);
  }
  /** The newest look's writes are in the map's style. */
  written(): void {
    clearTimeout(this.settling);
    if (this.queue) this.settling = setTimeout(() => { this.trusted = true; }, STALE_IDLE_MS);
  }
  /** The map has drawn all it has, and nothing on it moves. */
  idle(): void { if (this.trusted) this.end(true); }
  /** A style came in whole (or the map went away): what waits is not sent. */
  drop(): void { this.end(false); }
  /** A look is being taken in: ask for your `turn` before you write feature-state. */
  get waits(): boolean { return this.queue !== null; }
  /** Says true when it is time to send, false when it is not to be sent any more. */
  turn(): Promise<boolean> { return new Promise((r) => { if (this.queue) this.queue.push(r); else r(true); }); }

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
