/**
 * THE PHONE MAP'S STYLE (`PhoneMap.tsx`): the look composed whole (`nativeStyle`, `style.ts`), the generated images it
 * names, the lab's switches and the satellite corridors over it, the label hold that adopts its label layers, and the
 * caller's look key said when that look is drawn.
 *
 * Keyed on what changes how the map LOOKS — never on `gauges` (read through a ref: a feed tick goes to the `gauges`
 * source, not into a 225 ms style swap) and never on a caller's new-but-equal objects. Every change
 * here is a whole style handed over; `mapbox/useStyleJson.ts` writes the difference where it can, and only a style it cannot
 * write is a swap, which drops every feature-state (`PhoneMap.tsx` `onStyle` re-applies).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMapDepthUnit } from "../depth-unit";
import type { ChannelValues } from "../style";
import type { MapChrome } from "../map-props";
import { bindingScale, nativeImages, stretchBox, trueScale } from "./images";
import { heldLayers } from "../label-hold";
import { labStyle, useLab } from "../lab";
import { LOOK_WAIT_MAX_MS } from "../look-drawn";
import { NativeLookTracker } from "./lookTracker";
import type { MapProps } from "../map-props";
import { MARK_BOX_IMAGE, markBoxImage } from "../point-marks";
import { pngDataUri } from "../png";
import type { TraceCollection } from "../trace-geometry";
import { useCorridorGround } from "./useCorridorGround";
import { withCorridors } from "./corridorStyle";
import { LookCache } from "./lookCache";
import { holdStore, useAdoptedIds } from "./labelHold";
import type { RegionEvent } from "./mapbox/types";
import { panProbe } from "./panProbe";
import { tabProbe } from "./tabProbe";
import { chartImages } from "../chart-marks";
import { stockedImages } from "../stocked-marks";
import { dropImages, signImages, warmthImages } from "../conditions-marks";
import { spotBoxImage, spotBoxName, spotImages } from "./spot-marks";
import { nativeStyle } from "./style";

/** (T1303 B) how many composed looks are kept for a tab switched back to */
const LOOK_KEEP = 6;

/**
 * (T733) THE STYLE-BORNE VALUES BY CONTENT, only those the style reads. The lake channels (`stocked`, `survey`) are
 * labels in feature-state and the style reads nothing from them (`ChannelValues`, `profileChannel`): the lake facts
 * arriving a moment after a Run timing switch composed and swapped the whole style for nothing (a second compose).
 */
export function valuesKeyOf(cv: ChannelValues): string {
  return JSON.stringify([cv.status, cv.salmon, cv.method, cv.standing?.basins ?? null, cv.runs?.key ?? null]);
}

/** An empty source, so the gauge layers exist before the first feed tick arrives (as on the web). */
export const EMPTY_FC = '{"type":"FeatureCollection","features":[]}';

type Data = NonNullable<MapProps["data"]>;
type StyleProps = Pick<MapProps, "at" | "theme" | "view" | "modes" | "hide" | "show" | "groups" | "basemap" | "focus" | "veil" |
  "gauges" | "trace" | "spots" | "info" | "scan" | "corridors" | "stocked" | "charts" | "conditions" | "lookKey" | "onLookDrawn">;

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
  const { at, theme, view, modes, hide, show, groups, basemap, focus, veil, gauges, trace, spots, info, scan, corridors, stocked, charts, conditions, lookKey,
          onLookDrawn, values: cv, valuesKey, areaKey, traceLines, furniture, report } = p;
  const depthUnit = useMapDepthUnit();   // (T1403) the depth lines' numbers: a change is a style swap
  const gaugesNow = useRef(gauges);
  gaugesNow.current = gauges;
  // (T831) the route map's pins and lines likewise: in each style it is handed, then to the `trace-pins` / `trace` sources
  const tracePinsNow = useRef(trace?.pins);
  tracePinsNow.current = trace?.pins;
  const traceLinesNow = useRef(traceLines);
  traceLinesNow.current = traceLines;
  const askedKey = useRef<string | undefined>(undefined);
  if (lookKey !== askedKey.current) { askedKey.current = lookKey; tabProbe.ev("asked", { key: String(lookKey).slice(0, 40), view: String(view) }); }
  /*
   * (T1303 B) A TAB SWITCHED BACK TO IS NOT COMPOSED AGAIN (`lookCache.ts`): the last few looks are kept under what makes
   * them (the memo's key), valid while the gauge, route pin and route line inputs read through refs are the same objects.
   */
  const kept = useRef(new LookCache<ReturnType<typeof nativeStyle>, ReturnType<typeof nativeStyle>["style"]>(LOOK_KEEP));
  const look = useMemo(() => {
    const key = JSON.stringify([at.atlas, at.basemap, at.glyphs, at.sprite, at.assets, at.outside, theme, view, modes ?? {}, hide ?? [], show ?? [],
                                groups ?? {}, basemap, !!corridors, areaKey, valuesKey, !!focus, !!veil, depthUnit, scan ?? null]);
    if (tabProbe.on()) tabProbe.why("compose why", { atlas: String(at.atlas), assets: JSON.stringify(at.assets ?? null), theme, view: String(view), modes: JSON.stringify(modes ?? {}),
      hide: JSON.stringify(hide ?? []), show: JSON.stringify(show ?? []), groups: JSON.stringify(groups ?? {}), basemap: String(basemap), area: areaKey, values: valuesKey,
      focus: String(!!focus), veil: String(!!veil), depthUnit: String(depthUnit) });
    const gaugesIn = gaugesNow.current, pinsIn = tracePinsNow.current, linesIn = traceLinesNow.current;
    const had = kept.current.get(key, [gaugesIn, pinsIn, linesIn]);
    if (had) { tabProbe.ev("look kept"); return had; }
    const made = tabProbe.work("phone style compose", () => nativeStyle({ at, theme, view, modes, hide, show, groups, basemap: basemap ?? "map", waterGround: corridors ? "satellite" : undefined, focus: !!focus, veil: !!veil,
                        gauges: gaugesIn ?? EMPTY_FC, tracePins: pinsIn, traceLines: linesIn, areaData: JSON.parse(areaKey) as Data, values: cv, depthUnit, scan }));
    kept.current.put(key, [gaugesIn, pinsIn, linesIn], made);
    return made;
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [at.atlas, at.basemap, at.glyphs, at.sprite, at.assets, at.outside, theme, view, JSON.stringify(modes ?? {}),
     JSON.stringify(hide ?? []), JSON.stringify(show ?? []), JSON.stringify(groups ?? {}), basemap, !!corridors, areaKey, valuesKey, !!focus, !!veil, depthUnit, JSON.stringify(scan ?? null)]);
  // (T317) and the boundary mark label's box, named by its colours (the binding adds a name once and never replaces it)
  const markBoxName = `${MARK_BOX_IMAGE}.${furniture.card}.${furniture.ink}`.replace(/#/g, "");
  // (T316) and the spot faces and their name strip, named by the spot colours
  const spotColours = spots?.colours;
  const spotColourKey = spotColours ? `${spotColours.mark}|${spotColours.ground}` : "";
  // (T1401) the access marks' icons go to the binding only on a map that has marks of that kind (`access-icons.ts`)
  const hasAccess = !!info?.access?.length;
  // (T200) and the stocked lakes' badges, on a map that has them
  const hasStocked = !!stocked?.length, hasCharts = !!charts?.length;
  // (T2192) and the Conditions map's arrows, temperature labels and drops
  const hasSigns = !!conditions?.signs?.at.length, hasTemps = !!conditions?.temps?.length, hasDrops = !!conditions?.drops;
  const images = useMemo(() => {
    const g = markBoxImage(furniture.card, furniture.ink);
    const spotImgs: Record<string, unknown> = {};
    if (spotColours) {
      for (const f of spotImages(spotColours))
        spotImgs[f.name] = { source: { uri: pngDataUri(f.width, f.height, f.data), scale: bindingScale(f.pixelRatio) } };
      const b = spotBoxImage(spotColours);
      spotImgs[spotBoxName(spotColours)] = { source: { uri: pngDataUri(b.width, b.height, b.data), scale: bindingScale(b.pixelRatio) } };
    }
    for (const f of [...(hasStocked ? stockedImages(theme) : []), ...(hasCharts ? chartImages(theme) : []),
                     ...(hasSigns ? signImages(theme) : []), ...(hasTemps ? warmthImages(theme) : []), ...(hasDrops ? dropImages(theme) : [])])
      spotImgs[f.id] = { source: { uri: pngDataUri(f.width, f.height, f.data), scale: (f.boxed ? trueScale : bindingScale)(f.pixelRatio) } };
    return { ...nativeImages(theme, hasAccess), ...spotImgs,
             [markBoxName]: stretchBox(g) };
  }, [theme, markBoxName, spotColourKey, hasAccess, hasStocked, hasCharts, hasSigns, hasTemps, hasDrops]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { for (const e of look.errors) report(e); }, [look, report]);
  // (T420) a lab build's switches (`lab.ts`): today's style, the same object, unless one is flipped
  const lab = useLab();
  // (T903) keyed on the LOOK, never on `cv`'s object: equal values handed in new objects must not rebuild the style
  // (the same rule as `valuesKey`, T287); `look` is rebuilt whenever the values' content changes, so `cv` here is its own
  // (T1411) the satellite corridors over it (`corridorStyle.ts`): a new list or the plain ground on / off is a style swap
  // (T1541) and the Map layer's ground round them, read from the basemap: until it is, no satellite is drawn
  const ground = useCorridorGround(at, corridors, report);
  const drawn = useMemo(() => ({ corridors, ground }), [corridors, ground]);
  const shown = useMemo(() => {
    const had = kept.current.shownFor(look, lab, drawn, theme);
    if (had) return had;
    const value = tabProbe.work("phone style shown", () => withCorridors(labStyle(look.style, lab, cv), corridors, theme, report, ground));
    kept.current.keepShown(look, lab, drawn, theme, value);
    return value;
  }, [look, lab, drawn, theme]);  // eslint-disable-line react-hooks/exhaustive-deps
  /*
   * (T876) LABELS WAIT WHILE THE ZOOM MOVES (`label-hold.ts`): the camera's reports drive the hold; the style's label
   * layers are adopted under their sources (`mapbox/HeldLabels.tsx`) and only they re-render when it changes.
   */
  const hold = useMemo(() => holdStore(), []);
  const holdOn = useRef(lab.holdLabels);
  holdOn.current = lab.holdLabels;
  useEffect(() => { if (!lab.holdLabels) hold.machine.reset(); }, [lab.holdLabels, hold]);
  useEffect(() => () => hold.machine.reset(), [hold]);
  const heldNow = useMemo(() => tabProbe.work("phone style held layers", () => heldLayers(shown as unknown as Parameters<typeof heldLayers>[0])), [shown]);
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
    if (key !== null) { tabProbe.ev("look said", { key: key.slice(0, 40) }); lookSaid.current?.(key); }
    const waiting = looks.current.waiting();
    setLookWaiting(waiting);
    if (lookTimer.current && (handed || !waiting)) { clearTimeout(lookTimer.current); lookTimer.current = null; }
    if (waiting && !lookTimer.current) lookTimer.current = setTimeout(() => { lookTimer.current = null; sayLook(looks.current.expire()); }, LOOK_WAIT_MAX_MS);
  }, []);
  useEffect(() => () => { if (lookTimer.current) clearTimeout(lookTimer.current); }, []);
  // (T1404) "a new style" by content: the binding loads an equal style once (`look-drawn.ts`)
  const shownSig = useMemo(() => tabProbe.work("phone style signature", () => JSON.stringify(shown)), [shown]);
  useEffect(() => {
    if (lookKey === undefined) return;
    tabProbe.ev("style handed", { key: lookKey.slice(0, 40), view: String(view) });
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
