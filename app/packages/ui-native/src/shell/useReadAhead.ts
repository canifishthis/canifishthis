/**
 * WHAT IS FETCHED BEFORE IT IS ASKED FOR (T1795, moved out of Shell.tsx as it was): the release's files behind the map, the open water's
 * other regions, the parts of the app loaded later; and when the line is free for the map's heavier files.
 */
import { useEffect, useRef, useState } from "react";
import { useBackgroundPrefetch, useIdleOnce, useNet, useNetQuiet, useReleasePrefetch, useWaterRegionsAhead } from "@app/ui";
import { preloadParts } from "../part";
import type { ShellProps } from "./props";
import { afterLoadQuiet } from "./settle";

/** (T254) How long low-bandwidth mode waits with nothing downloading before the map's bait & fly marks are fetched. */
const GEAR_QUIET_MS = 15_000;

export function useReadAhead({ loader, prefetch, log, web, openItem }: {
  loader: NonNullable<ShellProps["loader"]> | null;
  /** the web: the release is read over the line, so its files are fetched ahead (a phone holds them) */
  prefetch: boolean;
  log: ShellProps["prefetchLog"];
  /** the web preloads its later parts when idle (the phone has them at once) */
  web: boolean;
  /** the water that is open, whose other regions go first */
  openItem: Parameters<typeof useWaterRegionsAhead>[2];
}) {
  /** (T186) the map's region reports drive the web prefetch; undefined (a phone): the map is not asked. (T182) The
   *  Salmon / Bait & fly files wait for its idle start on the web (`settled`), so first paint fetches paint alone. */
  const [settled, setSettled] = useState(!(prefetch && loader));
  /** (T1746) A water's own map has drawn. On a link straight to a water no browse map reports its region, so nothing settled while the reader
   *  looked at it, and the map had no DFO closures to paint. It frees the closures' files only (`settled`), not the bait & fly marks this map does not draw. */
  const [ownMapDrawn, setOwnMapDrawn] = useState(false);
  // (T253) and the background tier after it: every file an unnamed-stream tap reads, the region in view first
  // (T254) LOW-BANDWIDTH MODE: the background tier holds, the idle tier fetches only the region's file (no core), and the
  // map's bait & fly marks wait for a quiet line (15 s with nothing downloading). (T737) While the reader downloads (a
  // tap's files: the net's activity), the background tier starts nothing new.
  const netState = useNet();
  const background = useBackgroundPrefetch(prefetch ? loader : null, { onEvent: log ?? undefined,
                                                                       activity: netState.net?.activity ?? null });
  const lowNow = useRef(netState.mode.low);
  lowNow.current = netState.mode.low;
  useEffect(() => { background.scheduler?.signals({ lowData: netState.mode.low }); }, [background.scheduler, netState.mode.low]);
  // (T910) the web's unasked downloads wait for the page's load and a quiet spell (`shell/settle`)
  const onRegion = useReleasePrefetch(prefetch ? loader : null, () => setSettled(true), background.scheduler,
                                      () => lowNow.current, afterLoadQuiet);
  const quietLine = useNetQuiet(GEAR_QUIET_MS);
  // (T282) the parts loaded later (`part`): fetched once the line is quiet and the browser idle — so a later tap on
  // More, Conditions or a spot finds its code here. Not sooner: on a water's own page the chunk would compete with the
  // release files the hand-over waits for (any other start asked for it at once: startLink.web)
  const partsIdle = useIdleOnce(web && quietLine);
  useEffect(() => { if (partsIdle) void preloadParts(); }, [partsIdle]);
  // (T737, 2026-11-15) the open water's other regions (a Fraser part in Region 2: 3, 5, 7A) go first in the background
  // tier, behind what the reader is downloading — the page reads only its own part's region file
  useWaterRegionsAhead(background.scheduler, loader, openItem);
  return {
    netState, onRegion,
    /** the map may ask for its salmon and closure files */
    mapSettled: settled || ownMapDrawn,
    /** ...and for its bait & fly marks */
    gearSettled: settled && quietLine,
    /** (T1266) a tap before the map is painted is not its first report */
    onOwnMapDrawn: settled ? undefined : (from?: "tap") => { if (from !== "tap") setOwnMapDrawn(true); },
  };
}
