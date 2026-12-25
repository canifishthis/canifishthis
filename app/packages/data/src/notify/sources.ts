/**
 * (review 2026-11-20) WHAT THE BACKGROUND CHECK READS, made once for the periodic task and the push wake-up
 * (`apps/mobile` notify.native.ts): the gauges' `obs.json`, this build's version file and the release manifest, each by
 * conditional GET with its last copy kept (T741), and the gauge file held to a feed gate made FOR EACH RUN (T676 item 2:
 * a need never outlives the run that met it). Here, not in the native file, so a test can hold both: a gate made once at
 * module level, or a kept copy dropped, failed nobody before.
 */
import { createFeedGate, parseStockingFeed, reportFailure, stockingFeedRefusal, type AppVersion, type FeedGate, type StockingFeed } from "@app/core";
import { fetchObs } from "../feed/http";
import { parseManifest } from "../manifest";
import { timedFetch } from "../net/timeout";
import { conditionalJson, keepCopy, type HeldCopy } from "./conditional";

export interface CheckSourcesOptions {
  fetch: typeof fetch;
  /** the gauges' feed base (`<base>/obs.json`) */
  alertFeed: string;
  /** (T200) the stocking feed's base (`<base>/index.json`) */
  stockingFeed: string;
  manifestUrl: string;
  /** this build's version file, or null (no channel: no new-version notice) */
  versionFile: string | null;
  appVersion: AppVersion | null;
  /** the last copy of each file, with its ETag */
  held: { obs: HeldCopy; manifest: HeldCopy; version: HeldCopy; stocking: HeldCopy };
  /** (T200) the Facts page's copy of the stocking list: a newer one the check read is put there, so a tapped alert opens a page that has it */
  stockingPage: HeldCopy;
  /** tests: the gate a run is held to (default `createFeedGate(appVersion)`, a new one each call) */
  gate?: () => FeedGate;
}

/** when the page's copy of the stocking list was read; "": none, or one that does not parse (said), so it is replaced */
function pageHas(page: HeldCopy): string {
  const text = page.read();
  if (!text) return "";
  try { return String((JSON.parse(text) as { checkedAt?: unknown } | null)?.checkedAt ?? ""); } catch (e) { reportFailure(e); return ""; }
}

export function createCheckSources(o: CheckSourcesOptions) {
  const gate = o.gate ?? (() => createFeedGate(o.appVersion));
  // (T1694) one check waits for another (`runBackgroundCheck`), so no read may hang (`fetchObs` has limits of its own)
  const timed = timedFetch(o.fetch);
  /** (T200) the stocking list; null: there is no file (not published yet, or taken back), which is no failure */
  const stocking = async (): Promise<StockingFeed | null> => {
    const g = gate();
    let none = false;
    const ask: typeof fetch = async (u, i) => { const r = await timed(u, i); none = r.status === 404; return r; };
    try {
      const raw = await conditionalJson(`${o.stockingFeed}/index.json`, ask, o.held.stocking, (v) => {
        g.check(v, "stocking");
        const why = stockingFeedRefusal(v);
        if (why) throw new Error(`stocking index.json: ${why}`);
      });
      const feed = parseStockingFeed(raw);
      if (feed && !(pageHas(o.stockingPage) >= feed.checkedAt)) keepCopy(o.stockingPage, "stocking index.json for the Facts page", JSON.stringify(raw));
      return feed;
    } catch (e) { if (none) return null; throw e; }
  };
  return {
    stocking,
    obs: () => fetchObs(o.alertFeed, o.fetch, undefined, o.held.obs, gate()),
    latestApp: o.versionFile ? () => conditionalJson(o.versionFile!, timed, o.held.version) : null,
    // the kept copy is held to the same reader as a fresh one (`parseManifest` throws on a manifest it refuses)
    manifest: async () => parseManifest(await conditionalJson(o.manifestUrl, timed, o.held.manifest, (v) => { parseManifest(v); })),
  };
}
