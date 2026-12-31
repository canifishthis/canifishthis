/**
 * (T1910) THE DEPTH CHARTS' INDEX, over HTTP: `{base}/index.json` (`depth-charts/1`), R2's `charts/` on the data origin. NOT the release:
 * a release neither names it nor clears it.
 *
 * As the other feeds (`./stocking.ts`): a phone keeps the last copy and answers it at once; a fetch that fails, or an index this app
 * does not read, leaves it. NO FILE (404) IS NOT A FAILURE: no charts are published there, and the app shows none.
 */
import { depthChartsMade, depthChartsRefusal, isFeedTooNew, parseDepthCharts, reportFailure, type DepthChartIndex, type FeedGate } from "@app/core";

export interface DepthChartStore { read(): string | null; write(text: string): void }
export interface DepthChartSource {
  /** the last copy, at once; null: none on this device */
  kept(): DepthChartIndex | null;
  /** the newest: fetched at most once a day (`anew`: now), else the copy, else null. Never rejects. */
  latest(anew?: boolean): Promise<DepthChartIndex | null>;
  /** the last ask got no answer (not: there is no file). True until one does: the page asks again. */
  lost(): boolean;
  /** where a file named beside the index is (core `depthChartFile`), and of which making (`depthChartsMade`): the index read last says so */
  url(file: string): string;
}

const DEPTH_CHARTS_TTL_MS = 24 * 60 * 60_000;

/** `store` null (the web): the browser's own cache keeps the file, asked again each time (`no-cache`: a 304 when unchanged). */
export function httpDepthCharts(base: string, store: DepthChartStore | null = null, fetchImpl: typeof fetch = fetch,
                                opts: { ttlMs?: number; now?: () => number; gate?: FeedGate } = {}): DepthChartSource {
  const root = base.replace(/\/$/, ""), ttl = opts.ttlMs ?? DEPTH_CHARTS_TTL_MS, now = opts.now ?? Date.now;
  let held: { at: number; p: Promise<DepthChartIndex | null> } | null = null;
  let mine: { text: string; index: DepthChartIndex; made: string } | null = null;
  const as = (text: string, index: DepthChartIndex) => ({ text, index, made: depthChartsMade(index) });
  let looked = false, lost = false;
  const parse = (raw: unknown): DepthChartIndex => {
    const index = parseDepthCharts(raw);
    if (!index) throw new Error(`depth charts index.json: ${depthChartsRefusal(raw)}`);
    return index;
  };
  const kept = (): DepthChartIndex | null => {
    if (mine || looked) return mine?.index ?? null;
    looked = true;                                    // a damaged copy is said once, not at every ask
    const text = store?.read();
    if (text) try { mine = as(text, parse(JSON.parse(text))); } catch (e) { reportFailure(e); }
    return mine?.index ?? null;
  };
  /** reads the index into `mine`; throws when it cannot be had or read */
  const read = async (got: { answer: boolean }): Promise<void> => {
    const r = await fetchImpl(`${root}/index.json`, { cache: "no-cache" });
    if (r.status === 404) return;
    if (!r.ok) throw new Error(`depth charts index.json: HTTP ${r.status}`);
    const text = await r.text();
    got.answer = true;                                // what follows is a fault of the file: asking again gives the same
    kept();
    if (mine?.text === text) return;                  // unchanged: the same object, so nothing on screen moves
    const raw: unknown = JSON.parse(text);
    opts.gate?.check(raw, "charts");
    mine = as(text, parse(raw));
    try { store?.write(text); } catch (e) { reportFailure(e); }   // costs the next offline open
  };
  return {
    kept,
    lost: () => lost,
    // a region's own file is never kept on the way (`deploy/lib/charts.sh`) and is checked by its sha256
    url: (file) => `${root}/${file}${mine && !file.startsWith("region/") ? `?v=${mine.made}` : ""}`,
    latest(anew = false) {
      const t = now();
      if (anew || !held || t - held.at > ttl || held.at > t) {
        const got = { answer: false };
        const h: { at: number; p: Promise<DepthChartIndex | null> } = { at: t, p: read(got).then(() => { if (held === h) lost = false; }, (e: unknown) => {
          if (isFeedTooNew(e)) return;                // the gate raises the update prompt
          reportFailure(e);                           // (says nothing when it is only the line that is down)
          if (held === h) { held = null; lost = !got.answer; }               // asked again next time, not in a day
        }).then(kept) };
        held = h;
      }
      return held.p;
    },
  };
}
