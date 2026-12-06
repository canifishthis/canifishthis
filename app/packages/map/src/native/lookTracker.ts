/** (T566) THE PHONE MAP SAYS WHEN ITS LOOK IS DRAWN: `../look-drawn.ts` says why and how; this is the phone's half. */

/** The phone's sequence: style handed → style loaded → a full frame. */
export class NativeLookTracker {
  /** the key waiting to be said, and whether it waits for a style load first */
  private pending: { key: string; needsLoad: boolean } | null = null;
  private said: string | null = null;

  /** the signature (content) of the style last handed, for `handedStyle` */
  private sig: string | null = null;

  /**
   * (T1404) `handed` with "a new style" read from CONTENT: a style equal to the last one handed (a new object, the same words)
   * is not new: the binding does not load it again, so waiting for a load of it waits for ever.
   */
  handedStyle(key: string, signature: string): string | null {
    const changed = signature !== this.sig;
    this.sig = signature;
    return this.handed(key, changed);
  }

  /** (T1404) The wait ran out (`LOOK_WAIT_MAX_MS`): the key waiting is said as it is, the picture being whatever the map drew. */
  expire(): string | null {
    if (!this.pending) return null;
    const { key } = this.pending;
    this.pending = null;
    this.said = key;
    return key;
  }

  /**
   * A render of the map with `key`; `styleChanged`: the style handed to the binding is a new one in this render. Returns
   * the key to say AT ONCE — one handed with the style on screen unchanged and nothing waiting (the picture is already
   * that look; an idle map draws no frame to say it at) — else null.
   */
  handed(key: string, styleChanged: boolean): string | null {
    if (styleChanged) { this.pending = { key, needsLoad: true }; return null; }
    if (this.pending) { this.pending = { ...this.pending, key }; return null; }
    if (key === this.said) return null;
    this.said = key;
    return key;
  }

  /** The binding loaded the newest style handed. */
  styleLoaded(): void {
    if (this.pending) this.pending = { ...this.pending, needsLoad: false };
  }

  /** Is the map waiting on a frame to say a key (`onDidFinishRenderingFrameFully` is listened to only then)? */
  waiting(): boolean {
    return this.pending !== null;
  }

  /** A fully rendered frame (every tile in): the key now drawn, if one waited for it, else null. */
  fullFrame(): string | null {
    if (!this.pending || this.pending.needsLoad) return null;
    const { key } = this.pending;
    this.pending = null;
    this.said = key;
    return key;
  }
}
