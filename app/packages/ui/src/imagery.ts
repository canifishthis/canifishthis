/**
 * CAN THE SATELLITE IMAGERY BE REACHED — the hook half of "satellite is online-only" (owner 2026-10-21). The rule and
 * the words are in @app/core (`imagery.ts`); `mapModes` turns this answer and the reader's choice into the ground drawn.
 *
 * Three signals, any one down is down:
 *   - the device's own word (`Connectivity`): the web's `navigator.onLine` and its online/offline events; a phone's
 *     NetInfo (owner 2026-10-21 late). Where NetInfo's module is not linked the phone has no source: `watches` is
 *     false and it never says;
 *   - an imagery tile failing on the web map (`tileFailed`, from `MapProps.onImageryError`): a 404 is a hole Esri has
 *     no imagery for, not an outage (the provider's `outage`: `IMAGERY`, @app/core). (T1460) A failure with NO status
 *     is asked of the probe before it counts: Esri's 404 carries no CORS header, so the browser hides it as a network
 *     error, and every z19 hole outside town would turn satellite off. The probe answering is the hole; the probe
 *     failing is the outage. One probe at a time, however many tiles fail together;
 *   - a PROBE of one z0 tile, run when satellite is chosen and then every `recheckMs` while it is down — which is how
 *     it comes back by itself where nothing would say so. On a phone, whose map reports no failed tile
 *     (`probeWhileUp`), the probe also rechecks (4× slower) while it is up: the fallback for what NetInfo cannot see.
 * Nothing is asked while satellite is not chosen, and nothing while the device says it is offline: its online event
 * brings satellite back.
 * (T1415) A probe or tile the PROVIDER refused (401 / 403: the key or token; 429: rate-limited) is down too, and said
 * apart (`refused`): the reader's connection is not the cause, so the sheet must not say it is.
 */
import { useCallback, useEffect, useReducer, useRef } from "react";
import { IMAGERY, IMAGERY_START, imageryReach, imageryRefused, imageryUp, probeAnswer, type ProbeAnswer } from "@app/core";
import type { NetHints } from "@app/data";
import { frontInterval } from "./frontTimer";

export interface Connectivity {
  /** Can this platform say whether the device is online at all. */
  watches: boolean;
  /** This platform's map reports no failed imagery tile (the phone's binding), so the probe also rechecks while up. */
  probeWhileUp: boolean;
  /** The device's word now; `true` where it cannot say. */
  online(): boolean;
  /** Every change of the device's word; returns the unsubscribe. Never called where it cannot say. */
  subscribe(on: (online: boolean) => void): () => void;
  /**
   * (T231) A METERED connection now (cellular, or one the system calls expensive): what holds a large release download
   * for Wi-Fi. Absent: the platform cannot say (the web), read as not metered.
   */
  metered?(): boolean;
  /** (T231) Every change of `metered`; returns the unsubscribe. */
  watchMetered?(on: (metered: boolean) => void): () => void;
  /**
   * (T298) Metered, as the platform says it NOW (asked, not the last report — at a first start nothing has been
   * reported yet). Resolves false where it cannot say within a moment.
   */
  meteredNow?(): Promise<boolean>;
  /**
   * (T254) What the platform says about the link's speed (`@app/data` `NetHints`: the browser's `navigator.connection`,
   * a phone's NetInfo cellular generation and its Data Saver word). Absent: it says nothing.
   */
  hints?(): Partial<NetHints>;
  /** (T254) Every change of `hints`; returns the unsubscribe. */
  watchHints?(on: () => void): () => void;
}

export interface ImageryReachInput {
  /** Satellite is the reader's choice — the only time anything is asked. */
  wanted: boolean;
  connectivity: Connectivity;
  /** One imagery tile: what did it answer (`probeAnswer`, @app/core)? A throw is "down". */
  probe: () => Promise<ProbeAnswer>;
  /** How often a down imagery is asked again. */
  recheckMs?: number;
}

export interface ImageryReachVM {
  up: boolean;
  /** (T1415) down because the provider refused the app (key or token refused, or rate-limited), while online */
  refused: boolean;
  /** An imagery tile failed with this HTTP status (undefined: no response at all). */
  tileFailed: (status: number | undefined) => void;
}

export function useImageryReach({ wanted, connectivity, probe, recheckMs = 30_000 }: ImageryReachInput): ImageryReachVM {
  const [s, dispatch] = useReducer(imageryReach, IMAGERY_START,
    (start) => ({ ...start, online: connectivity.online() }));
  useEffect(() => connectivity.subscribe((on) => dispatch({ type: on ? "online" : "offline" })), [connectivity]);

  const probeNow = useRef(probe);
  probeNow.current = probe;
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  /** (T1460) a probe is out: tiles failing together ask once (the shipped probe always settles: its own abort timeout) */
  const asking = useRef(false);
  /** (T1460 review) counts the tiles that failed outright: a probe sent before one of them cannot answer "reached" over it */
  const outages = useRef(0);
  const check = useCallback(() => {
    if (asking.current) return;
    asking.current = true;
    const sentAt = outages.current;
    void probeNow.current().catch((): ProbeAnswer => "down").then((answer) => {
      asking.current = false;
      const ok = answer === "up";
      if (!alive.current || (ok && outages.current !== sentAt)) return;
      dispatch({ type: ok ? "reached" : answer === "down" ? "failed" : "refused" });
    });
  }, []);

  const asks = wanted && (!connectivity.watches || s.online);
  // the first word on choosing satellite (and on the device coming back): one probe
  useEffect(() => { if (asks) check(); }, [asks, check]);
  // and again while it is down; a phone, whose map never says a tile failed, also while it is up
  useEffect(() => {
    if (!asks || (!s.failed && !connectivity.probeWhileUp)) return;
    // (T1402) only at the front
    return frontInterval(check, s.failed ? recheckMs : recheckMs * 4);
  }, [asks, s.failed, connectivity.probeWhileUp, recheckMs, check]);

  const asksNow = useRef(asks);
  asksNow.current = asks;
  const tileFailed = useCallback((status: number | undefined) => {
    // (T1460) no status: a hole the browser hid (no CORS header on the 404) or the network; the probe tells which.
    // Nothing is asked while the device says offline (its own word already holds satellite down).
    if (status === undefined) { if (asksNow.current) check(); return; }
    if (IMAGERY.outage(status)) {
      outages.current++;
      const answer = probeAnswer(status);
      dispatch({ type: answer === "refused" || answer === "limited" ? "refused" : "failed" });
    }
  }, [check]);
  return { up: imageryUp(s), refused: imageryRefused(s), tileFailed };
}
