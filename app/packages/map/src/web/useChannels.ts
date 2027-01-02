/**
 * THE CHANNELS (the colouring engine, `colouring.ts`): the day's status and the Conditions standings go to ONE
 * engine, which labels the tiles already loaded and installs the values. New values are one `Colouring.set`: a day is
 * one paint property (the day is in the style); a feed refresh or a horizon relabels the loaded tiles' sections
 * (feature-state only). New labels, or none, are the release-swap sequence in `Colouring.set` — and what it clears that
 * is not ours (the selected highlight, the active mode's pushed data) is put back here.
 */
import { readingDayOf, salmonDayIndex } from "@app/core";
import { useEffect, useRef } from "react";
import type * as maplibregl from "maplibre-gl";
import type { WebRenderer } from "./renderer";
import { LABEL_SOURCE_LAYERS, bankInput, halfInput, issueInput, knownInput, methodInput, runsInput, runsKeyOf, salmonInput, standingInput, statusInput, stockedInput, surveyInput, temperatureInput, withoutEngineKeys,
         type Channel, type ChannelInput, type TileRenderer, type TileSections } from "../colouring";
import type { MapProps } from "../map-props";
import { sourceTiles, tileIds } from "./tileIds";
import { atlasTarget, copyTarget, layerHandle, publicSections } from "./handles";
import { devCost, forcePublic, rebuilding, styledOnce, whenAtlas } from "./ready";
import type { WebMapRefs } from "./refs";
import type { Lit } from "./useHighlight";

type Channels = Pick<MapProps, "at" | "theme" | "data" | "status" | "standing" | "temps" | "lakes" | "salmon" | "method" | "issue" | "halves" | "runs" | "known">;

export function useChannels(refs: WebMapRefs, { wasLit, wasWater, wasCue, wasNear, wasInSeason }: Lit,
                            { at, theme, data, status, standing, temps, lakes, salmon, method, issue, halves, runs, known }: Channels) {
  const { map, renderer, adapter, copy, colouring } = refs;
  const latestData = useRef(data);
  latestData.current = data;
  const latestTheme = useRef(theme);
  latestTheme.current = theme;
  /** The tiles this map holds, and what a clear must put back — the same for every channel. */
  const tileRenderer = (m: maplibregl.Map, r: WebRenderer): TileRenderer => ({
    loaded: () => {
      const held = forcePublic() ? null : sourceTiles(m, "atlas");
      const read = held?.map((t) => tileIds(t, LABEL_SOURCE_LAYERS));
      // (T1742) and the open water's own sections: read from the file, some are in no tile this map has loaded
      return [...(read && read.every((x) => x !== null) ? read as TileSections[] : [publicSections(m)]), copy.current.tile()];
    },
    restore: () => {
      adapter.current.highlight(r.states(() => []), [...wasLit.current], [...wasWater.current], wasCue.current, [...wasNear.current],
                                [...wasInSeason.current]);
      for (const [layerId, values] of Object.entries(withoutEngineKeys(latestData.current ?? {}, () => {})))
        adapter.current.setData(layerHandle(m, r), layerId, values);
    },
  });
  /** One channel's input, to the engine, once the atlas exists — the one path both channels take. */
  const toChannel = (channel: Channel, input: ChannelInput | null, kind: string) => {
    const m = map.current, c = colouring.current, r = renderer.current;
    if (!m || !c || !r) return;
    return whenAtlas(m, () => {
      const t0 = performance.now(), c0 = c.calls;
      c.set(layerHandle(m, r), atlasTarget(m, r, copy.current, copyTarget(m)), tileRenderer(m, r), channel, input, latestTheme.current);
      devCost({ t: t0, ms: performance.now() - t0, calls: c.calls - c0, kind });
    });
  };
  /*
   * (T1681) THE MAP REBUILT UNDER US: MapLibre rebuilds its style after a lost graphics context, and after a return to the
   * page finds its workers ended (iOS, short of memory). It says so with `webglcontextrestored`, and leaves feature-state,
   * which is every colour on the water, to us. Put back once the new style is in, before its tiles are.
   */
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const again = () => {
      if (rebuilding.delete(m)) styledOnce.add(m);
      const c = colouring.current, r = renderer.current;
      if (!c || !r) return;
      r.forget();
      copy.current.forgetStates();
      c.rebuilt(layerHandle(m, r), atlasTarget(m, r, copy.current, copyTarget(m)), tileRenderer(m, r), latestTheme.current);
    };
    // a theme or tab changed in between waits for the style too (`afterLoad`); a map lost before its first load has that still
    const onLost = () => { if (styledOnce.delete(m)) rebuilding.add(m); };
    const onRestored = () => { onLost(); void m.once("style.load", again); };
    m.on("webglcontextlost", onLost);
    m.on("webglcontextrestored", onRestored);
    return () => { m.off("webglcontextlost", onLost); m.off("webglcontextrestored", onRestored); m.off("style.load", again); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one listener per map; everything it reads is a ref
  }, [map.current]);
  const statusDay = status ? readingDayOf(status.day) : 0;
  // (T796 A6) with the salmon handed over, the day's DFO finfish closures paint closed on Standard (`statusInput`)
  useEffect(() => toChannel("status", status ? statusInput(status, salmon) : null, `status:${statusDay}`),
            [status?.index, statusDay, status?.only, salmon?.facts, at.atlas]);
  useEffect(() => toChannel("standing", standing ? standingInput(standing) : null, "standing"),
            [standing?.labels, standing?.values, at.atlas]);
  // (T2151) the rivers' own water temperature: the step IS the label, a feed refresh relabels the loaded tiles
  useEffect(() => toChannel("temp", temps ? temperatureInput(temps) : null, "temp"), [temps?.labels, temps?.steps, at.atlas]);
  // the lake modes (Depth, Stocked): the release's lake facts — a new release relabels both, a new day the stocked bands
  useEffect(() => toChannel("survey", lakes ? surveyInput(lakes) : null, "survey"), [lakes?.facts, at.atlas]);
  useEffect(() => toChannel("stocked", lakes ? stockedInput(lakes) : null, `stocked:${lakes?.day ?? ""}`),
            [lakes?.facts, lakes?.day, at.atlas]);
  // (T211) the Salmon colouring: chain labels once per release, the day in the style — the toggle never reaches here
  const salmonDay = salmon ? salmonDayIndex(salmon.day) : -1;
  useEffect(() => toChannel("salmon", salmon ? salmonInput(salmon, status) : null, `salmon:${salmonDay}`),
            [salmon?.facts, salmonDay, salmon?.only, status?.index, at.atlas]);
  // (T1029) the one-bank cue: the salmon feed's bank places, one label per section for the facts (the day is the salmon's)
  useEffect(() => toChannel("bank", salmon ? bankInput(salmon) : null, "bank"), [salmon?.facts, at.atlas]);
  // (T1029 Q6) the rule book's one-half closures: from the salmon head alone (`halves`), their own label (`bb`), drawn
  // by the Standard map
  useEffect(() => toChannel("half", halves ? halfInput(halves) : null, "half"), [halves?.halves, at.atlas]);
  // (T213) the gear marks: profile labels once per release, the day in the gear layers' paint
  const methodDay = method ? readingDayOf(method.day) : -1;
  useEffect(() => toChannel("method", method ? methodInput(method) : null, `method:${methodDay}`),
            [method?.facts, methodDay, at.atlas]);
  // (T759) the issue stripe: the issue waters' sections labelled once (the style draws them in the Salmon view only)
  useEffect(() => toChannel("issue", issue ? issueInput(issue) : null, "issue"), [issue?.sections, at.atlas]);
  // (T2192) what is known of a river on the Conditions map: the sum IS the label, another day relabels the loaded tiles
  useEffect(() => toChannel("known", known ? knownInput(known) : null, "known"), [known?.of, known?.key, at.atlas]);
  // (T199) the run timing: the state for the species and pentad IS the label — a change relabels the loaded tiles
  const runsKey = runsKeyOf(runs);
  useEffect(() => toChannel("runs", runs ? runsInput(runs) : null, `runs:${runsKey}`), [runs?.facts, runsKey, at.atlas]);
}
