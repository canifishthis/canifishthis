/**
 * (T1680) HOW THE WEB READS A TILE ARCHIVE'S BYTES, so that one lost request costs one request and not the page.
 *
 * pmtiles js keeps the PROMISE of an archive's header and directories (`SharedPromiseCache`), a failed one too: one
 * request lost as the map started left the whole map empty until a reload. `openPMTiles` keeps only good answers
 * (`ResolvedValueCache`), so the next read asks again. That cache does not share a read in flight, so `SharedSource` does.
 *
 * SHARED, for a second reason: Chrome's private windows answer the second of two equal range requests made at the same
 * moment with its first bytes only, status 206 and the full Content-Length (measured 2026-12-22: 40 of 40 rounds; none in
 * an ordinary window). Equal ranges in flight are one request here. A body still shorter than its range is asked for once
 * more past the browser's cache, and then REFUSED by name, never handed on as a tile (W46).
 */
import { FetchSource, PMTiles, ResolvedValueCache, type DecompressFunc, type RangeResponse, type Source } from "pmtiles";

/** One range being read, and how many callers still want it. */
interface InFlight { answer: Promise<RangeResponse>; stop: AbortController; wanted: number }

export class SharedSource implements Source {
  private readonly flights = new Map<string, InFlight>();
  private readonly plain: Source;
  private readonly fresh: Source;
  /** `fresh`: the same archive past the browser's cache, for a body that came short. */
  constructor(plain: Source, fresh: Source = plain) { this.plain = plain; this.fresh = fresh; }

  getKey(): string { return this.plain.getKey(); }

  getBytes(offset: number, length: number, signal?: AbortSignal, etag?: string): Promise<RangeResponse> {
    const key = `${offset}+${length}|${etag ?? ""}`;
    let f = this.flights.get(key);
    if (!f) {
      const stop = new AbortController();
      const made: InFlight = { answer: this.whole(offset, length, stop.signal, etag), stop, wanted: 0 };
      f = made;
      this.flights.set(key, made);
      const end = () => { if (this.flights.get(key) === made) this.flights.delete(key); };
      made.answer.then(end, end);
    }
    return this.join(key, f, signal);
  }

  /** One caller's share of a read: its own abort ends only its share; the last one out stops the request. */
  private join(key: string, f: InFlight, signal?: AbortSignal): Promise<RangeResponse> {
    f.wanted++;
    if (!signal) return f.answer;
    return new Promise((resolve, reject) => {
      const leave = () => {
        // forgotten before it is stopped: a caller that comes next must start its own read, not join a stopped one
        if (--f.wanted === 0 && this.flights.get(key) === f) { this.flights.delete(key); f.stop.abort(signal.reason); }
        reject(signal.reason as Error);
      };
      if (signal.aborted) { leave(); return; }
      signal.addEventListener("abort", leave, { once: true });
      f.answer.then(resolve, reject).finally(() => signal.removeEventListener("abort", leave));
    });
  }

  private async whole(offset: number, length: number, signal: AbortSignal, etag?: string): Promise<RangeResponse> {
    const first = await this.plain.getBytes(offset, length, signal, etag);
    if (first.data.byteLength === length) return first;
    const again = await this.fresh.getBytes(offset, length, signal, etag);
    // the first read asks for 16 KB from the start, and an archive smaller than that is whole
    if (again.data.byteLength === length || offset === 0) return again;
    throw new Error(`tile archive ${this.getKey()}: ${again.data.byteLength} of ${length} bytes came for the range at ${offset}, twice`);
  }
}

/** The archive at `address`, read with `decompress`: every PMTiles the web opens is opened here. */
export function openPMTiles(address: string, decompress: DecompressFunc): PMTiles {
  const fresh = new FetchSource(address);
  fresh.mustReload = true;
  return new PMTiles(new SharedSource(new FetchSource(address), fresh), new ResolvedValueCache(), decompress);
}
