/**
 * (T50, T929) WHERE EACH BOUNDARY MARK'S LABEL HANGS on the phone map (`PhoneMap.tsx`), chosen at each camera rest
 * (`labelAnchor.ts`).
 */
import { PixelRatio } from "react-native";
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { MapProps } from "../map-props";
import type { MarkLabelAnchor } from "../marks";
import { labelRoom } from "../labelRoom";
import { WIDEST_SCALE_LABEL, scaleLabelWidth } from "../chrome";
import { TEXT_GROWTH_CAP } from "../textCap";
import { nativeLabelAnchors } from "./labelAnchor";
import type { Live } from "./live";
import type { MapRefs } from "./mapbox/types";

export function useMarkAnchors(live: Live, p: {
  marks: MapProps["marks"];
  marksNow: MutableRefObject<MapProps["marks"]>;
  map: MapRefs["map"];
  drawn: boolean;
  report: (e: unknown) => void;
  /** (T1484) where the scale bar stands (`MapProps.insetTop`, `cornerHeight`): a label is kept clear of it */
  insetTop: number; cornerHeight: number | undefined;
  /** (T2107) and clear of the screen's own buttons (`MapProps.rail`) */
  rail: MapProps["rail"];
}) {
  const { marks, marksNow, map: mapRef, drawn, report, insetTop, cornerHeight, rail } = p;

  /** (T50, T929) how each mark's label hangs from its own point, kept inside the map as the web's `markers.ts` does
   *  (`labelAnchor`): chosen where the camera settles, from each ring's screen x; the label's point never moves */
  const [labelAt, setLabelAt] = useState<{ key: string; at: readonly (MarkLabelAnchor | null)[] }>({ key: "", at: [] });
  // (T734) only a map that is mounted, styled and has drawn is asked (`nativeLabelAnchors`): asked before, the binding's
  // `project` threw a NullPointerException on the native main thread and closed the app
  useEffect(() => { live.mountedNow.current = true; return () => { live.mountedNow.current = false; }; }, []);
  const railNow = useRef(rail);
  railNow.current = rail;
  const anchorMarks = useCallback(async () => {
    const ms = marksNow.current ?? [], w = live.size.current.width;
    if (!ms.some((k) => k.label) || !w) return;
    // (T1484) inside the map and clear of the scale bar (its label grows with the text size, as `ScaleBar` draws it)
    const fontScale = Math.min(Math.max(PixelRatio.getFontScale() || 1, 1), TEXT_GROWTH_CAP);
    const next = await nativeLabelAnchors(ms, w, mapRef.current,
                                          () => live.mountedNow.current && live.styledNow.current && live.rendered.current, report,
                                          labelRoom(live.size.current.height, insetTop, cornerHeight, fontScale, scaleLabelWidth(WIDEST_SCALE_LABEL, fontScale), railNow.current));
    const key = JSON.stringify(ms);
    if (!next || JSON.stringify(marksNow.current ?? []) !== key) return;
    setLabelAt((was) => (was.key === key && JSON.stringify(was.at) === JSON.stringify(next) ? was : { key, at: next }));
  }, [report, insetTop, cornerHeight]);
  // asked again once the map has drawn (anchors asked before it were skipped)
  useEffect(() => { void anchorMarks(); }, [JSON.stringify(marks ?? []), anchorMarks, drawn, JSON.stringify(rail ?? null)]);  // eslint-disable-line react-hooks/exhaustive-deps

  return { labelAt, anchorMarks };
}
