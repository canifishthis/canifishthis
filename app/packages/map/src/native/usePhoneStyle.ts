/**
 * THE PHONE MAP'S STYLE (`PhoneMap.tsx`): the look composed whole (`nativeStyle`, `style.ts`), the generated images it
 * names, the lab's switches and the satellite corridors over it, the label hold that adopts its label layers, and the
 * caller's look key said when that look is drawn.
 *
 * Keyed on what changes how the map LOOKS — never on `gauges` (read through a ref: a feed tick goes to the `gauges`
 * source, not into a 225 ms style swap) and never on a caller's new-but-equal objects. The Mapbox binding takes a whole
 * style, so every change here is a style swap, which drops every feature-state (`PhoneMap.tsx` `onStyle` re-applies).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMapDepthUnit } from "../depth-unit";
import type { ChannelValues } from "../style";
import type { MapChrome } from "../map-props";
import { nativeImages } from "./images";
import { heldLayers } from "../label-hold";
import { labStyle, useLab } from "../lab";
import { LOOK_WAIT_MAX_MS } from "../look-drawn";
import { NativeLookTracker } from "./lookTracker";
import type { MapProps } from "../map-props";
import { MARK_BOX_IMAGE, markBoxImage } from "../point-marks";
import { pngDataUri } from "../png";
import type { TraceCollection } from "../trace-geometry";
import { withCorridors } from "./corridorStyle";
import { holdStore, useAdoptedIds } from "./labelHold";
import type { RegionEvent } from "./mapbox/types";
import { panProbe } from "./panProbe";
import { spotBoxImage, spotBoxName, spotImages } from "./spot-marks";
import { nativeStyle } from "./style";

/** An empty source, so the gauge layers exist before the first feed tick arrives (as on the web). */
export const EMPTY_FC = '{"type":"FeatureCollection","features":[]}';

type Data = NonNullable<MapProps["data"]>;
type StyleProps = Pick<MapProps, "at" | "theme" | "view" | "modes" | "hide" | "show" | "groups" | "basemap" | "focus" | "veil" |
  "gauges" | "trace" | "spots" | "info" | "corridors" | "lookKey" | "onLookDrawn">;

export function usePhoneStyle(p: StyleProps & {
  /** The colouring's style-borne values (`useNativeColouring`), and their content as text (`PhoneMap.tsx` `valuesKey`). */
  values: ChannelValues; valuesKey: string;
  /** The area layers' values as text (`PhoneMap.tsx` `areaKey`): a change is a style swap. */
  areaKey: string;
  /** (T831) the route lines copied out of the atlas so far (`useAtlasOverlays`). */
  traceLines: TraceCollection;
  furniture: MapChrome;
  report: (e: unknown) => void;
}) {
  const { at, theme, view, modes, hide, show, groups, basemap, focus, veil, gauges, trace, spots, info, corridors, lookKey,
          onLookDrawn, values: cv, valuesKey, areaKey, traceLines, furniture, report } = p;
  const depthUnit = useMapDepthUnit();   // (T1403) the depth lines' numbers: a change is a style swap
  const gaugesNow = useRef(gauges);
  gaugesNow.current = gauges;
  // (T831) the route map's pins and lines likewise: in each style it is handed, then to the `trace-pins` / `trace` sources
  const tracePinsNow = useRef(trace?.pins);
  tracePinsNow.current = trace?.pins;
  const traceLinesNow = useRef(traceLines);
  traceLinesNow.current = traceLines;
  const look = useMemo(
    () => nativeStyle({ at, theme, view, modes, hide, show, groups, basemap: basemap ?? "map", focus: !!focus, veil: !!veil,
                        gauges: gaugesNow.current ?? EMPTY_FC, tracePins: tracePinsNow.current,
                        traceLines: traceLinesNow.current, areaData: JSON.parse(areaKey) as Data, values: cv, depthUnit }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [at.atlas, at.basemap, at.glyphs, at.sprite, at.assets, at.outside, theme, view, JSON.stringify(modes ?? {}),
     JSON.stringify(hide ?? []), JSON.stringify(show ?? []), JSON.stringify(groups ?? {}), basemap, areaKey, valuesKey, !!focus, !!veil, depthUnit]);
  // (T317) and the boundary mark label's box, named by its colours (the binding adds a name once and never replaces it)
  const markBoxName = `${MARK_BOX_IMAGE}.${furniture.card}.${furniture.ink}`.replace(/#/g, "");
  // (T316) and the spot faces and their name strip, named by the spot colours
  const spotColours = spots?.colours;
  const spotColourKey = spotColours ? `${spotColours.mark}|${spotColours.ground}` : "";
  // (T1401) the access marks' icons go to the binding only on a map that has marks of that kind (`access-icons.ts`)
  const hasAccess = !!info?.access?.length;
  const images = useMemo(() => {
    const g = markBoxImage(furniture.card, furniture.ink);
    const spotImgs: Record<string, unknown> = {};
    if (spotColours) {
      for (const f of spotImages(spotColours))
        spotImgs[f.name] = { source: { uri: pngDataUri(f.width, f.height, f.data), scale: f.pixelRatio } };
      const b = spotBoxImage(spotColours);
      spotImgs[spotBoxName(spotColours)] = { source: { uri: pngDataUri(b.width, b.height, b.data), scale: b.pixelRatio } };
    }
    return { ...nativeImages(theme, hasAccess), ...spotImgs,
             [markBoxName]: { source: { uri: pngDataUri(g.width, g.height, g.data), scale: g.pixelRatio },
                              stretchX: g.stretchX, stretchY: g.stretchY, content: g.content } };
  }, [theme, markBoxName, spotColourKey, hasAccess]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { for (const e of look.errors) report(e); }, [look, report]);
  // (T420) a lab build's switches (`lab.ts`): today's style, the same object, unless one is flipped
  const lab = useLab();
  // (T903) keyed on the LOOK, never on `cv`'s object: equal values handed in new objects must not rebuild the style
  // (the same rule as `valuesKey`, T287); `look` is rebuilt whenever the values' content changes, so `cv` here is its own
  // (T1411) the satellite corridors over it (`corridorStyle.ts`): a new list or the plain ground on / off is a style swap
  const shown = useMemo(() => withCorridors(labStyle(look.style, lab, cv), corridors, theme),
    [look, lab, corridors, theme]);  // eslint-disable-line react-hooks/exhaustive-deps
  /*
   * (T876) LABELS WAIT WHILE THE ZOOM MOVES (`label-hold.ts`): the camera's reports drive the hold; the style's label
   * layers are adopted under their sources (`mapbox/HeldLabels.tsx`) and only they re-render when it changes.
   */
  const hold = useMemo(() => holdStore(), []);
  const holdOn = useRef(lab.holdLabels);
  holdOn.current = lab.holdLabels;
  useEffect(() => { if (!lab.holdLabels) hold.machine.reset(); }, [lab.holdLabels, hold]);
  useEffect(() => () => hold.machine.reset(), [hold]);
  const heldNow = useMemo(() => heldLayers(shown as unknown as Parameters<typeof heldLayers>[0]), [shown]);
  const adopted = useAdoptedIds(heldNow);
  const onRegionIsChanging = useCallback((e: RegionEvent) => {
    if (holdOn.current) hold.machine.moving(e.nativeEvent?.zoom);
  }, [hold]);
  /*
   * (T566) THE CALLER'S LOOK, SAID WHEN DRAWN (`MapProps.lookKey`, `look-drawn.ts`): a key handed with a new style waits
   * for that style to load and then for a full frame — the frame the binding's held picture lifts at (T451) — so the
   * caller's key changes with the picture, never half a second before it. `lookWaiting` listens to full frames only while
   * a key waits.
   */
  const looks = useRef(new NativeLookTracker());
  const lookSaid = useRef(onLookDrawn);
  lookSaid.current = onLookDrawn;
  const [lookWaiting, setLookWaiting] = useState(false);
  // (T1404) a key waits at most `LOOK_WAIT_MAX_MS`: a load or a frame that never comes must not hold the caller's key for ever
  const lookTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** `handed`: a key was just handed (its wait starts afresh); a frame or a load only keeps the wait it has */
  const sayLook = useCallback((key: string | null, handed = false) => {
    if (key !== null) lookSaid.current?.(key);
    const waiting = looks.current.waiting();
    setLookWaiting(waiting);
    if (lookTimer.current && (handed || !waiting)) { clearTimeout(lookTimer.current); lookTimer.current = null; }
    if (waiting && !lookTimer.current) lookTimer.current = setTimeout(() => { lookTimer.current = null; sayLook(looks.current.expire()); }, LOOK_WAIT_MAX_MS);
  }, []);
  useEffect(() => () => { if (lookTimer.current) clearTimeout(lookTimer.current); }, []);
  // (T1404) "a new style" by content: the binding loads an equal style once (`look-drawn.ts`)
  const shownSig = useMemo(() => JSON.stringify(shown), [shown]);
  useEffect(() => {
    if (lookKey === undefined) return;
    sayLook(looks.current.handedStyle(lookKey, shownSig), true);
  }, [shownSig, lookKey, sayLook]);
  // (T451, the pan probe's build) each style handed to the binding, and what changed since the last one
  const lookWas = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    if (!panProbe.on()) return;
    const now: Record<string, string> = { view: String(view), theme, modes: JSON.stringify(modes ?? {}), hide: JSON.stringify(hide ?? []),
      show: JSON.stringify(show ?? []), groups: JSON.stringify(groups ?? {}), basemap: String(basemap), area: areaKey, values: valuesKey };
    const was = lookWas.current;
    lookWas.current = now;
    panProbe.styleHanded(was ? Object.keys(now).filter((k) => now[k] !== was[k]).join("+") || "same" : "first");
  }, [look]);  // eslint-disable-line react-hooks/exhaustive-deps
  return { look, shown, images, markBoxName, lab, hold, holdOn, adopted, heldNow, onRegionIsChanging, looks: looks.current, sayLook,
           lookWaiting };
}
