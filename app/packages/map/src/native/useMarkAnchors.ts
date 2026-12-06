/**
 * (T50, T929) WHERE EACH BOUNDARY MARK'S LABEL HANGS on the phone map (`PhoneMap.tsx`), chosen at each camera rest
 * (`labelAnchor.ts`).
 */
import { useCallback, useEffect, useState, type MutableRefObject } from "react";
import type { MapProps } from "../map-props";
import type { MarkLabelAnchor } from "../marks";
import { nativeLabelAnchors } from "./labelAnchor";
import type { Live } from "./live";
import type { MapRefs } from "./mapbox/types";

export function useMarkAnchors(live: Live, p: {
  marks: MapProps["marks"];
  marksNow: MutableRefObject<MapProps["marks"]>;
  map: MapRefs["map"];
  drawn: boolean;
  report: (e: unknown) => void;
}) {
  const { marks, marksNow, map: mapRef, drawn, report } = p;

  /** (T50, T929) how each mark's label hangs from its own point, kept inside the map as the web's `markers.ts` does
   *  (`labelAnchor`): chosen where the camera settles, from each ring's screen x; the label's point never moves */
  const [labelAt, setLabelAt] = useState<{ key: string; at: readonly (MarkLabelAnchor | null)[] }>({ key: "", at: [] });
  // (T734) only a map that is mounted, styled and has drawn is asked (`nativeLabelAnchors`): asked before, the binding's
  // `project` threw a NullPointerException on the native main thread and closed the app
  useEffect(() => { live.mountedNow.current = true; return () => { live.mountedNow.current = false; }; }, []);
  const anchorMarks = useCallback(async () => {
    const ms = marksNow.current ?? [], w = live.size.current.width;
    if (!ms.some((k) => k.label) || !w) return;
    const next = await nativeLabelAnchors(ms, w, mapRef.current,
                                          () => live.mountedNow.current && live.styledNow.current && live.rendered.current, report);
    const key = JSON.stringify(ms);
    if (!next || JSON.stringify(marksNow.current ?? []) !== key) return;
    setLabelAt((was) => (was.key === key && JSON.stringify(was.at) === JSON.stringify(next) ? was : { key, at: next }));
  }, [report]);
  // asked again once the map has drawn (anchors asked before it were skipped)
  useEffect(() => { void anchorMarks(); }, [JSON.stringify(marks ?? []), anchorMarks, drawn]);  // eslint-disable-line react-hooks/exhaustive-deps

  return { labelAt, anchorMarks };
}
