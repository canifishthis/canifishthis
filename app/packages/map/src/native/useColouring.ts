/**
 * THE PHONE'S COLOURING ENGINE (T74) — the same `Colouring` the web map runs (`colouring.ts`), fed the same way: each
 * atlas tile's sections are labelled the moment the tile is reported, with every channel's label (status, standing,
 * the lake modes, salmon, method). What differs is only the platform's plumbing, all of it here:
 *
 *   the tile     the engine's per-tile ids (`TileFeed`, handed in by the map; Mapbox's are the tile server's
 *                `onTileIds`, `mapbox/tiles.ts`): the tile REQUEST, with the tile's ids read from
 *                the same local archive — so the labels usually land before the tile is parsed.
 *                The tiles reported are kept (`TileHold`) for what a new labelling or a style swap must relabel.
 *   the states   batched per source-layer into ONE `setFeatureStates` bridge call per burst, not one per section;
 *                nothing is sent before the map has drawn once (MapLibre Native (before T1433) dereferenced a renderer that does not
 *                exist yet: N2's SIGSEGV), and what was asked for before is sent then.
 *   the values   a channel's values that live in the STYLE (the day's profiles, the salmon day, the basins' standings)
 *                come back as `values`, which the map writes into the style it hands the binding (`nativeStyle`).
 *                Most such changes are layer writes and keep every label (`stylePatch.ts`, T2149); a style swap (theme,
 *                view) drops every feature-state: `swapped()` makes the engine forget what it labelled and labels the
 *                tiles it holds again.
 *   parked       a channel this tab does not draw keeps its labels on the map (`Colouring.park`, T2149).
 */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Colouring, LABEL_SOURCE_LAYERS, bankInput, halfInput, issueInput, knownInput, methodInput, runsInput, runsKeyOf, salmonInput, standingInput, statusInput, stockedInput, surveyInput, temperatureInput,
         type Channel, type ChannelInput, type LabelTarget, type TileRenderer } from "../colouring";
import type { MapAdapter } from "../contract";
import type { MapProps } from "../map-props";
import type { ChannelValues } from "../style";
import { TileHold, type TileIdsEvent } from "./tile-hold";
import { unsetValue } from "../sections";
import { keyedBatch, tileSections } from "../tile-keys";
import type { CopyTarget, WaterCopy } from "../water-copy";
import { readingDayOf, salmonDayIndex } from "@app/core";
import { useLab } from "../lab";
import { panProbe } from "./panProbe";
import { tabProbe } from "./tabProbe";
import type { TileFeed } from "./mapbox/types";

/** What the engine asks of the patched atlas `VectorSource` (`VectorSourceRef`, deps.md). */
export interface AtlasSource {
  setFeatureStates(sourceLayer: string, ids: string[], states: Record<string, unknown>[]): Promise<void>;
  removeFeatureState(f: { id?: string | number; sourceLayer: string }, key?: string): Promise<void>;
  watchTiles(sourceLayers: string[]): Promise<void>;
  nativeTag(): number;
}

type Channels = Pick<MapProps, "status" | "standing" | "temps" | "lakes" | "salmon" | "method" | "issue" | "halves" | "runs" | "known" | "parked">;

/**
 * (T369 D14) THE PHONE'S FEATURE-STATE QUEUE, per source-layer, in the order asked. A layer CLEARED is not sent as
 * `removeFeatureState({sourceLayer})`: MapLibre Native (before T1433) applied a frame's removals AFTER its sets, so a clear followed by
 * the relabelling in the same frame wiped the new labels (the highlight's own bug, fixed by 8a5b5bd the same way). It
 * is queued as a NULL write of every key the queue has set on that layer (a null state is unset to every paint), in
 * order with the sets around it — one `setFeatureStates` call per layer per burst.
 *
 * (T451) ONE WRITE PER SECTION PER BURST. A section written twice in a burst (a clear's null write, then its relabel —
 * a tab switch that drops a channel) is sent ONCE, the writes merged in order: MapLibre Native (before T1433) could draw a frame between
 * two writes of one batch, and that frame showed the section with every key nulled (the streams grey for a frame
 * entering Map from Runs). Each section now goes from its old state straight to its new one.
 */
export class StateQueue {
  private q = new Map<string, Map<string, Record<string, unknown>>>();
  /** what each layer wears, by this queue: the ids and every key ever set there */
  private worn = new Map<string, { ids: Set<string>; keys: Set<string> }>();
  get size(): number { return this.q.size; }
  set(layer: string, id: string, s: Record<string, unknown>): void {
    let b = this.q.get(layer);
    if (!b) this.q.set(layer, b = new Map());
    const was = b.get(id);
    b.set(id, was ? { ...was, ...s } : s);
    let w = this.worn.get(layer);
    if (!w) this.worn.set(layer, w = { ids: new Set(), keys: new Set() });
    w.ids.add(id);
    for (const k of Object.keys(s)) w.keys.add(k);
  }
  /** Every state on `layer` unset: what is queued for it is dropped, and every id it wears gets its keys written unset (`unsetValue`: false or "", never null, T832). */
  clear(layer: string): void {
    this.q.delete(layer);
    const w = this.worn.get(layer);
    if (!w || !w.ids.size) return;
    // (T832) each key's non-null sentinel: iOS's bridge drops a null-valued key, so a null clear never reached the map
    const nulls = Object.fromEntries([...w.keys].map((k) => [k, unsetValue(k)]));
    this.q.set(layer, new Map([...w.ids].map((id) => [id, nulls])));
    this.worn.set(layer, { ids: new Set(), keys: new Set() });
  }
  /** A style swap dropped every state: nothing is worn any more. */
  forget(): void { this.worn.clear(); }
  /** The batches to send now, one per layer, and the queue emptied. */
  drain(): [string, string[], Record<string, unknown>[]][] {
    const out = [...this.q].map(([l, b]) => [l, [...b.keys()], [...b.values()]] as [string, string[], Record<string, unknown>[]]);
    this.q.clear();
    return out;
  }
  dispose(): void { this.q.clear(); this.worn.clear(); }
}

export interface NativeColouring {
  /** The channels' style-borne values, for `nativeStyle`. */
  values: ChannelValues;
  /** (T2149) Another number when the labels the style's values speak of are of another feed or index. */
  labelling: number;
  /** The atlas source attached (or re-attached): ask it for its tiles. */
  attached(): void;
  /** A style finished loading: every feature-state is gone. */
  swapped(): void;
  /** (T1742) The open water was read from the file: label its sections, which no tile event may name. */
  water(): void;
  /** The probe's sample (development measurement, `EXPO_PUBLIC_COLOUR_PROBE`): is this section's colour on the map? */
  coloured(id: number): boolean;
}

export function useNativeColouring(o: {
  atlas: () => AtlasSource | null;
  /** (T1154) the per-tile ids (`mapbox/tiles.ts`) */
  tiles: TileFeed;
  copy: () => WaterCopy;
  toCopy: CopyTarget;
  /** Put back what a clear took that was not the engine's (the highlight, pushed data): resend them. */
  restore: () => void;
  /** The map has drawn once: feature-state may be sent. */
  ready: boolean;
  theme: string;
  atlasUrl: string;
  report: (e: unknown) => void;
} & Channels): NativeColouring {
  panProbe.render();                   // (T273) this hook runs on every render of the native map
  // the engine's adapter on a phone: its one call (`setChannel`) writes nothing — the style's values are read from the
  // same inputs in the render that hands them over (`values`, T451)
  const adapter = useMemo(() => ({ setChannel: () => {} }) as unknown as MapAdapter, []);
  const engine = useRef<Colouring | null>(null);
  engine.current ??= new Colouring(adapter);
  const hold = useRef(new TileHold(o.tiles.sentMax));
  const tag = useRef<number | null>(null);
  const ready = useRef(o.ready);
  ready.current = o.ready;
  /** Unmounted: a batch still queued goes nowhere (its source's view is gone). */
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; queue.current.dispose(); }; }, []);
  const ref = useRef(o);
  ref.current = o;

  /** Each section whose state the map has acknowledged, one bit per id (the probe's ground truth). */
  const acked = useRef(new Uint8Array(0));
  const ack = (id: number) => {
    if ((id >> 3) >= acked.current.length) {
      const g = new Uint8Array(Math.max((id >> 3) + 1, acked.current.length * 2, 1024));
      g.set(acked.current);
      acked.current = g;
    }
    acked.current[id >> 3]! |= 1 << (id & 7);
  };

  // THE BATCH: per source-layer, sent in one call per burst once the map has drawn
  const queue = useRef(new StateQueue());
  /** (T273) labels queued so far (the pan probe's count per tile) */
  const labelled = useRef(0);
  const queued = useRef(false);
  /** (T451, the pan probe's build) a style load's relabel not yet acknowledged; a section acknowledged before it */
  const swapPending = useRef(false);
  const lastAck = useRef<{ layer: string; id: string } | null>(null);
  /*
   * (T420) THE SEND GAP, a lab switch: MapLibre Native (before T1433) applied each `setFeatureStates` batch to EVERY tile it holds and
   * re-evaluates and re-uploads their paint (the stressed profile: 33–44 % of the app's CPU in a glide, ~45 batches a
   * round). With a gap, a burst after a quiet spell still goes at once; bursts closer than the gap wait for it, so a
   * glide sends a few large batches instead of one per tile. 0 = one batch per burst (today).
   */
  const gap = useRef(0);
  gap.current = useLab().stateGapMs;
  const lastFlush = useRef(-Infinity);
  const flush = useCallback(() => {
    queued.current = false;
    lastFlush.current = performance.now();   // a gap between flushes, not a time of day: the frame timer
    const src = ref.current.atlas();
    if (!src || !ready.current || !alive.current) return;
    for (const [layer, handles, all] of tabProbe.work("colour flush drain", () => queue.current.drain())) {
      // (T1446) each section's state goes to its atlas feature's KEY (`tile-keys.ts`); one no feature has is not sent
      const { ids, states, sent: sentFor } = keyedBatch(handles, all);
      const sent = panProbe.send();
      tabProbe.ev("states sent", { layer, n: ids.length });
      void tabProbe.work(`colour setFeatureStates ${layer} x${ids.length}`, () => src.setFeatureStates(layer, ids, states))
        .then(() => {
          sent();
          for (const id of sentFor) ack(Number(id));
          if (panProbe.on() && ids.length) {
            lastAck.current = { layer, id: ids[0]! };
            if (swapPending.current) { swapPending.current = false; panProbe.acked(); }
          }
        })
        .catch(ref.current.report);
    }
  }, []);
  const schedule = useCallback(() => {
    if (queued.current) return;
    queued.current = true;
    setTimeout(flush, Math.max(0, lastFlush.current + gap.current - performance.now()));
  }, [flush]);
  useEffect(() => { if (o.ready && queue.current.size) schedule(); }, [o.ready, schedule]);

  const target = useMemo<LabelTarget>(() => ({
    setState: (layer, id, s) => {
      queue.current.set(layer, String(id), s);
      labelled.current += 1;
      schedule();
      // (T175) a label for one of the water copy's sections is the copy's too — the one pathway
      const fresh = ref.current.copy().fresh(id, s);
      if (fresh) ref.current.toCopy.set(id, fresh);
    },
    clearAll: (layer) => {
      // (T369 D14) null writes in the queue's order, never a whole-layer removal applied after the frame's sets
      queue.current.clear(layer);
      acked.current = new Uint8Array(0);
      schedule();
      const copy = ref.current.copy();
      for (const id of copy.ids)
        if ((copy.layerOf(id) ?? layer) === layer && copy.drop(id)) ref.current.toCopy.remove(id);
    },
  }), [schedule]);
  const renderer = useMemo<TileRenderer>(() => ({
    // (T1742) and the open water's own sections: read from the file, some are in no tile this map has asked for
    loaded: () => [...hold.current.all(), ref.current.copy().tile()],
    restore: () => ref.current.restore(),
  }), []);

  /** Ask the binding for every tile's ids again (it forgets what it sent): the attach, a new archive, a lost tile. */
  const resyncing = useRef(false);
  const rewatch = useCallback(() => {
    resyncing.current = true;
    const src = ref.current.atlas();
    if (!src) return;
    try { tag.current = src.nativeTag(); } catch { return; }
    if ((globalThis as { __tbNoTileEvents?: boolean }).__tbNoTileEvents) return;   // (T420) the experiment build only
    void src.watchTiles([...LABEL_SOURCE_LAYERS]).catch(ref.current.report);
  }, []);

  // THE TILE EVENT: label the tile at once (the engine skips every id that already wears its labels)
  useEffect(() => {
    return ref.current.tiles.onTileIds((e: TileIdsEvent) => {
      if (tag.current === null) { try { tag.current = ref.current.atlas()?.nativeTag() ?? null; } catch { /* not mounted */ } }
      if (tag.current === null || e.tag !== tag.current) return;
      if (!e.layers) {
        // (T420) a repeat: its ids came once already and were labelled then
        panProbe.repeat();
        if (hold.current.touch(e)) return;
        // just after the hold was emptied (a new archive, a re-watch) a repeat already on its way is expected to miss;
        // the binding forgets what it sent with the same step, so the tile comes whole on its next request
        if (resyncing.current) return;
        ref.current.report(new Error(`${ref.current.tiles.event}: repeat of tile ${e.z}/${e.x}/${e.y} not held (${hold.current.size} held); re-watching`));
        rewatch();
        return;
      }
      resyncing.current = false;
      // (T1446) the tile's ids are KEYS: held, and labelled, as the handles they name
      const t = hold.current.put({ ...e, layers: tileSections(e.layers) });
      const c = engine.current!;
      const before = labelled.current;
      if (c.active) c.label(target, t);
      panProbe.tile(labelled.current - before);
    });
  }, [target, rewatch]);
  // another archive is other tiles: what was held means nothing for it, and the binding must send them all again
  const firstUrl = useRef(true);
  useEffect(() => {
    hold.current.clear();
    resyncing.current = true;
    if (firstUrl.current) { firstUrl.current = false; return; }
    rewatch();
  }, [o.atlasUrl, rewatch]);

  const attached = rewatch;
  const swapped = useCallback(() => {
    const c = engine.current!;
    if (panProbe.on()) {
      // (T451) does a section labelled before the load still wear its state? (asked before the relabel is sent)
      swapPending.current = true;
      const was = lastAck.current, src = ref.current.atlas() as unknown as
        { getFeatureState?: (f: { id: string; sourceLayer: string }) => Promise<Record<string, unknown>> } | null;
      if (was && src?.getFeatureState)
        void src.getFeatureState({ id: was.id, sourceLayer: was.layer })
          .then((st) => panProbe.kept(Object.keys(st ?? {}).length > 0),
                (e: unknown) => { panProbe.kept(null); ref.current.report(e); });
    }
    c.reset();
    queue.current.forget();
    acked.current = new Uint8Array(0);
    if (c.active) tabProbe.work("colour relabel after swap", () => { for (const t of renderer.loaded()) c.label(target, t); });
  }, [target, renderer]);
  const water = useCallback(() => { engine.current!.label(target, ref.current.copy().tile()); }, [target]);

  /*
   * (T451) EACH CHANNEL'S INPUT, made once per change and handed to the engine (the web's `useChannels`, the same calls)
   * — and its STYLE-BORNE VALUES read from the same input IN THIS RENDER (`values` below). They were the engine's
   * `setChannel` through state, one render after the tab's modes: a tab switch handed the binding the new modes with the
   * old (or no) day profiles first and the values a render later — two style swaps, the first drawing the streams
   * without their colours (the flicker going to the Map tab).
   */
  const { status, standing, temps, lakes, salmon, method, issue, halves, runs, known } = o;
  const statusDay = status ? readingDayOf(status.day) : 0;
  // (T796 A6) with the salmon handed over, the day's DFO finfish closures paint closed on Standard (`statusInput`)
  const statusIn = useMemo(() => (status ? statusInput(status, salmon) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status?.index, statusDay, status?.only, salmon?.facts, o.atlasUrl]);
  const standingIn = useMemo(() => (standing ? standingInput(standing) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [standing?.labels, standing?.values, o.atlasUrl]);
  const tempIn = useMemo(() => (temps ? temperatureInput(temps) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [temps?.labels, temps?.steps, o.atlasUrl]);
  const surveyIn = useMemo(() => (lakes ? surveyInput(lakes) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lakes?.facts, o.atlasUrl]);
  const stockedIn = useMemo(() => (lakes ? stockedInput(lakes) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lakes?.facts, lakes?.day, o.atlasUrl]);
  const salmonDay = salmon ? salmonDayIndex(salmon.day) : -1;
  const salmonIn = useMemo(() => (salmon ? tabProbe.work("salmon input", () => salmonInput(salmon, status)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [salmon?.facts, salmonDay, salmon?.only, status?.index, o.atlasUrl]);
  // (T1029) the one-bank cue's labels: the salmon feed's bank places, fixed for the facts (the day is the salmon's)
  const bankIn = useMemo(() => (salmon ? bankInput(salmon) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [salmon?.facts, o.atlasUrl]);
  // (T1029 Q6) the rule book's one-half closures' labels (`bb`): from the salmon head alone, drawn by the Standard map
  const halfIn = useMemo(() => (halves ? halfInput(halves) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [halves?.halves, o.atlasUrl]);
  const methodDay = method ? readingDayOf(method.day) : -1;
  const methodIn = useMemo(() => (method ? methodInput(method) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [method?.facts, methodDay, o.atlasUrl]);
  // (T759) the issue stripe's labels: the sections of the waters with a shown DFO issue (the style draws them in Salmon only)
  const issueIn = useMemo(() => (issue ? issueInput(issue) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [issue?.sections, o.atlasUrl]);
  // (T2192) what is known of a river on the Conditions map: the sum IS the label, another day relabels
  const knownIn = useMemo(() => (known ? knownInput(known) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [known?.of, known?.key, o.atlasUrl]);
  // (T199) the run timing: the state IS the label, a species or month change relabels
  const runsKey = runsKeyOf(runs);
  const runsIn = useMemo(() => (runs ? tabProbe.work("runs input", () => runsInput(runs)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runs?.facts, runsKey, o.atlasUrl]);
  const toChannel = (channel: Channel, input: ChannelInput | null) =>
    tabProbe.work(`colour channel ${channel}${input ? "" : " off"}`, () => (!input && ref.current.parked?.includes(channel)
      ? engine.current!.park({} as never, channel, ref.current.theme)
      : engine.current!.set({} as never, target, renderer, channel, input, ref.current.theme)));
  useEffect(() => toChannel("status", statusIn), [statusIn]);        // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("standing", standingIn), [standingIn]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("temp", tempIn), [tempIn]);              // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("survey", surveyIn), [surveyIn]);        // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("stocked", stockedIn), [stockedIn]);     // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("salmon", salmonIn), [salmonIn]);        // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("bank", bankIn), [bankIn]);              // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("half", halfIn), [halfIn]);              // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("method", methodIn), [methodIn]);        // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("issue", issueIn), [issueIn]);          // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("known", knownIn), [knownIn]);          // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => toChannel("runs", runsIn), [runsIn]);              // eslint-disable-line react-hooks/exhaustive-deps
  // (T2149) after the channels: one this look draws (or any, once the pair is not proven) keeps no labels without its data
  const parkedKey = (o.parked ?? []).join();
  useEffect(() => engine.current!.unpark(target, renderer, ref.current.parked ?? []), [parkedKey]);  // eslint-disable-line react-hooks/exhaustive-deps
  /** What the engine's `setChannel` would write for each channel (`Colouring.set`: `input.values()`, or null). */
  const values = useMemo<ChannelValues>(() => ({
    issue: null,   // (T759) the stripe is labels (`gi`) and a layer; the style reads no values
    known: null,   // (T2192) what is known of a river is labels (`kn`); the style reads no values
    bank: null,    // (T1029) the one-bank cue is labels (`bk`); its day is the salmon channel's
    temp: null,    // (T2151) the temperatures are labels (`temp`); the style reads no values
    half: null,    // (T1029 Q6) the book's closed halves are labels (`bb`); the style reads no values
    status: (statusIn?.values() ?? null) as ChannelValues["status"],
    standing: (standingIn?.values() ?? null) as ChannelValues["standing"],
    survey: (surveyIn?.values() ?? null) as ChannelValues["survey"],
    stocked: (stockedIn?.values() ?? null) as ChannelValues["stocked"],
    salmon: (salmonIn?.values() ?? null) as ChannelValues["salmon"],
    method: (methodIn?.values() ?? null) as ChannelValues["method"],
    runs: (runsIn?.values() ?? null) as ChannelValues["runs"],
  }), [statusIn, standingIn, surveyIn, stockedIn, salmonIn, methodIn, runsIn]);

  // (T2149) THE LABELS THE STYLE'S VALUES SPEAK OF (a profile, a chain: an index into one file). The labels come a moment after the
  // style: written over labels of the last file, new values would colour an open river closed. A tab that hands none changes nothing.
  const labelsOf = useRef<{ n: number; of: Map<Channel, object> }>({ n: 0, of: new Map() }).current;
  for (const [ch, input] of [["status", statusIn], ["salmon", salmonIn], ["method", methodIn]] as const) {
    if (!input || labelsOf.of.get(ch) === input.labels.of) continue;
    if (labelsOf.of.has(ch)) labelsOf.n += 1;
    labelsOf.of.set(ch, input.labels.of);
  }

  const coloured = useCallback((id: number) =>
    (id >> 3) < acked.current.length && (acked.current[id >> 3]! & (1 << (id & 7))) !== 0, []);
  return { values, labelling: labelsOf.n, attached, swapped, water, coloured };
}
