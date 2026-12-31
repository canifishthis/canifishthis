import { useEffect, useRef } from "react";
import { now } from "@app/core";
import type { ReleaseLoader } from "@app/data/release";
import type { WaterSource } from "@app/data";
import { prewarmRegs, restSearch, warmSearchIndex } from "@app/ui";

/** (T286) How long after the release is up the regulations are made ready (the map draws first). */
const PREWARM_MS = 1500;
/** The regulations made ready (one set of reads, whoever asks); a failure is dropped: the tap asks again and says it. */
const regsReady = (loader: ReleaseLoader): Promise<void> => prewarmRegs(loader, { files: true }).catch(() => {});

/**
 * (T286) the regulations made ready while the reader looks at the map (idle, a moment after the release is up): the
 * first tap of a session then costs what every later one does. A PHONE ONLY: it holds every file, so this reads nothing
 * from the network (the web twin, prewarm.web.ts, does nothing: there the first tap opens the store).
 */
export function usePrewarmRegs(loader: ReleaseLoader | null): void {
  useEffect(() => {
    if (!loader) return;
    // (T250) RN 0.88 removed InteractionManager; requestIdleCallback is its named successor (same "after the frame" wait)
    let idle: number | null = null;
    const t = setTimeout(() => {
      idle = requestIdleCallback(() => {
        void regsReady(loader);
      });
    }, PREWARM_MS);
    return () => { clearTimeout(t); if (idle !== null) cancelIdleCallback(idle); };
  }, [loader]);
}

/** (T1013) How long after the map is paired the Runs feed is read (the map's own first paint goes first). */
const PREWARM_RUNS_MS = 4000;

/**
 * (T1013, staging report 50e342ef056ab300: the first switch to Runs was slow)
 * THE RUNS FEED READ AHEAD, on a phone: idle, a few seconds after the map is paired. It is the source's own `latest()`,
 * the one the Runs tab asks (held for the hour, `httpRunTiming`): ONE load path, whichever asks first; the tab's first
 * open then waits for nothing that is already read. Its failures are the source's (reported there; it never rejects).
 */
export function usePrewarmRuns(source: { latest(): Promise<unknown> } | null | undefined, paired: boolean): void {
  useEffect(() => {
    if (!source || !paired) return;
    let idle: number | null = null;
    const t = setTimeout(() => { idle = requestIdleCallback(() => { void source.latest(); }); }, PREWARM_RUNS_MS);
    return () => { clearTimeout(t); if (idle !== null) cancelIdleCallback(idle); };
  }, [source, paired]);
}

/** (T1535) How long after the release is up a lake's Facts files are read (the regulations' prewarm and the map's first paint go first). */
const PREWARM_FACTS_MS = 6000;

/**
 * (T1535, owner 2026-12-11 on build 53: "first load of a lake in facts took foreverrrrrr") THE FACTS FILES READ AHEAD, on a
 * phone: idle, a few seconds after the release is up, the water-facts file and the lake file are read and decoded (measured
 * cold on the emulator: 70-115 ms of decode on the page's first open, none on the next). They are the loader's own memoised
 * reads (`waterFacts()`, `lakes()`): ONE load path, whichever asks first. A failure is dropped: the page asks again and says it.
 */
export function usePrewarmFacts(loader: ReleaseLoader | null): void {
  useEffect(() => {
    if (!loader) return;
    let idle: number | null = null;
    const t = setTimeout(() => {
      idle = requestIdleCallback(() => {
        void loader.waterFacts().catch(() => {});
        void loader.lakes().catch(() => {});
      });
    }, PREWARM_FACTS_MS);
    return () => { clearTimeout(t); if (idle !== null) cancelIdleCallback(idle); };
  }, [loader]);
}

/** How long after the release is up search's names are read (the regulations go first): soon, for a slow phone takes seconds over them and many a reader starts with a search. */
const PREWARM_SEARCH_MS = 3000;
/** ... and how long after the reader last went somewhere: a water just tapped reads first (the phone's reads wait in one queue). */
const PREWARM_SEARCH_QUIET_MS = 2000;

/**
 * SEARCH MADE READY AHEAD, on a phone: idle, some seconds after the release is up, once the regulations are ready, and while no
 * page is just opening (`route`: where the reader is; `opening`: a tapped water not on screen yet), the list of names is read and built in slices
 * (`warmSearchIndex`, the list search itself asks for when it opens: ONE load path), so the first letters typed do not wait for it.
 * It takes only idle moments (`searchPace.ts`), and rests (`restSearch`) while a water is being opened and for `PREWARM_SEARCH_QUIET_MS` after the reader went somewhere, as the page's own reads
 * go first; the look-up of a tapped water rests it, too (`waterOpener`).
 */
export function usePrewarmSearch(loader: ReleaseLoader | null, source: WaterSource, route: unknown, opening: boolean): void {
  useEffect(() => {
    const goOn = restSearch();
    const t = opening ? null : setTimeout(goOn, PREWARM_SEARCH_QUIET_MS);
    return () => { if (t !== null) clearTimeout(t); goOn(); };
  }, [route, opening]);
  const up = useRef<{ source: WaterSource; at: number; asked: boolean } | null>(null);
  useEffect(() => {
    if (!loader) return;
    if (up.current?.source !== source) up.current = { source, at: now(), asked: false };
    const u = up.current;
    if (u.asked) return;
    let idle: number | null = null;
    const t = setTimeout(() => { idle = requestIdleCallback(() => {
      u.asked = true;
      void regsReady(loader).then(() => warmSearchIndex(source, { ahead: true }));
    }); },
                         Math.max(PREWARM_SEARCH_QUIET_MS, u.at + PREWARM_SEARCH_MS - now()));
    return () => { clearTimeout(t); if (idle !== null) cancelIdleCallback(idle); };
  }, [loader, source, route, opening]);
}
