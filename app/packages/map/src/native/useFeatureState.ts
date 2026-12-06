/**
 * THE PHONE MAP'S FEATURE-STATE (`PhoneMap.tsx`), written only once a style has loaded and the map has drawn (`live.ts`
 * `rendered`): the colouring's atlas watch, the per-feature data that is not a colouring, and the selection. A style
 * swap drops every feature-state; `gen` (bumped by `PhoneMap.tsx` `onStyle`) sends them all again.
 */
import { useEffect, useRef, type MutableRefObject } from "react";
import { now as clockNow, type SectionKey } from "@app/core";
import { withoutEngineKeys } from "../colouring";
import type { MapAdapter, MapRenderer } from "../contract";
import type { MapProps } from "../map-props";
import { litKey } from "../sections";
import type { Live } from "./live";
import { panProbe } from "./panProbe";
import type { useNativeColouring } from "./useColouring";

type Data = NonNullable<MapProps["data"]>;

export function useFeatureState(live: Live, p: Pick<MapProps, "highlight" | "water" | "near" | "inSeason"> & {
  selection: NonNullable<MapProps["selection"]>;
  colouring: ReturnType<typeof useNativeColouring>;
  adapter: MutableRefObject<MapAdapter>;
  renderer: MapRenderer;
  sectionData: Data;
  gen: number; styled: boolean; drawn: boolean;
  report: (e: unknown) => void;
}) {
  const { highlight, water, near, inSeason, selection, colouring, adapter, renderer, sectionData, gen, styled, drawn, report } = p;
  // (T74) the atlas asked for its tiles' ids — again after every style load (the binding may re-create the source)
  // only once the map has drawn: before that the source's native view may not be resolvable by its tag yet
  // (T420) keyed on the STABLE `attached`, never the hook's result object (new each render): keyed on that, every render
  // — one per camera settle — asked the binding to watch again, and each watch re-sent every tile it had requested with
  // all its ids (~28 a second while circling one place on the stressed emulator, every label of them redundant)
  const { attached: colouringAttached, swapped: colouringSwapped } = colouring;
  useEffect(() => { if (live.atlas.current && styled && drawn) colouringAttached(); }, [gen, styled, drawn, colouringAttached]);

  // PUSHED PER-FEATURE DATA that is not a colouring (the engine's keys are refused, as on the web: one pathway); a
  // value a feature already holds is not sent again (`onceSink`)
  useEffect(() => {
    if (!styled || !drawn || !live.atlas.current) return;
    const h = renderer.states(() => []);
    panProbe.src("data");
    for (const [layerId, values] of Object.entries(withoutEngineKeys(sectionData, report))) {
      try { adapter.current.setData(h, layerId, values); } catch (e) { report(e); }
    }
  }, [sectionData, gen, styled, drawn, report, renderer]);

  // THE SELECTION: only the highlight's keys (`selected`, and the rest of the water's `water`) are cleared, per
  // feature, from the ids lit last time
  const wasLit = useRef<SectionKey[]>([]);
  /** (T508) what the lit effect last wrote (`litText` at the style generation it wrote into), for `onDrawn` */
  const litWritten = useRef<string | null>(null);
  // (T499) keyed on WHAT is lit (`litKey`), never on the arrays: the same ids in new arrays (a caller's re-render) clear
  // nothing and light nothing — on a phone that clear and relight drew a frame with the water unlit
  const litText = litKey(highlight, water, selection, near, inSeason);
  const litNow = useRef({ highlight, water, near, inSeason });
  litNow.current = { highlight, water, near, inSeason };
  useEffect(() => {
    const { highlight, water, near, inSeason } = litNow.current;
    if (!styled || !drawn || !live.atlas.current || !highlight) return;
    panProbe.src("lit");
    adapter.current.highlight(renderer.states(() => wasLit.current), [...highlight], [...(water ?? [])], selection,
                              [...(near ?? [])], [...(inSeason ?? [])]);
    wasLit.current = [...highlight, ...(water ?? []), ...(near ?? []), ...(inSeason ?? [])];
    litWritten.current = `${litText}|${gen}`;
    // (T716, test bed only) when a lit set reached the map, and the frame after: the tap cue's arrival (`[cue]`, epoch ms)
    if ((globalThis as { __openProbe?: boolean }).__openProbe) {
      const raf = (globalThis as { requestAnimationFrame?: (f: () => void) => unknown }).requestAnimationFrame;
      const n = highlight.length;
      raf?.(() => console.log(`[cue] ${JSON.stringify({ wall: clockNow(), n })}`));
    }
  }, [litText, selection, gen, styled, drawn, report, renderer]);

  return { litText, litWritten, colouringSwapped };
}
