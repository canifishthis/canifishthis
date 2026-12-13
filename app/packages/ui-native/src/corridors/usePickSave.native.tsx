/** (T1540, T1545) See `./usePickSave.d.ts`. */
import { reportFailure } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { placeKey, waterFrame, type LatLon, type Route } from "@app/ui";
import type { StreamPlace } from "@app/data/regs/place";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, useWindowDimensions, View } from "react-native";
import { PICK_SAVE_WORDS } from "@app/core/corridor-save";
import { PickSaveCard } from "./PickSave";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import type { PickSaveArgs } from "./usePickSave";
import { useCorridorSave, type CorridorWater } from "./useCorridorSave";
import { frameAbove } from "./growingRead";
import { pickMark } from "./pickMark";

/** The water's Map view is in front: the open water's own window can open there at once. */
const onWaterMap = (r: Route, item: string) => {
  const f = waterFrame(r);
  return r.mode === "water" && !r.spot && f !== null && f.item === item && f.view === "map";
};

/** What a card is for (T1545): a named water, or the unnamed section a tap opened. */
type Offer = { readonly item: ItemId | null; readonly sid: SectionId | null; readonly at: LatLon | null; readonly name: string };
/** The card in front, as a key: a named water by its item, an unnamed reach by its section; null: no card. */
const cardKey = (r: Route): string | null => {
  const f = waterFrame(r);
  return f === null ? null : f.item !== null ? `item:${f.item}` : `sid:${f.tapSid}`;
};

/**
 * An unnamed section's save is kept under its durable PLACE (AGENTS rule 5: never a section id): its stream's key and the
 * section's middle measure, from the existing place code (`@app/ui/place` `placeOf`, `lines`).
 */
const placeItem = (p: StreamPlace): string => `place:${p.blk}:${p.m}`;
/** Room kept above the panel for the lower ring and its hand (share of the screen's height). */
const RING_ROOM = 0.08;
/** An open section (no length shipped) is looked for this far round the tap, metres. */
const OPEN_REACH_M = 25_000;
/** The box the section's lines are read in: the tap point and the section's own length (it cannot run further from it). */
function reachBox(at: LatLon, spanM: number | null): [number, number, number, number] {
  const r = spanM ?? OPEN_REACH_M;
  const dLat = r / 110_540, dLon = r / (111_320 * Math.cos((at.lat * Math.PI) / 180));
  return [at.lon - dLon, at.lat - dLat, at.lon + dLon, at.lat + dLat];
}

type State = { readonly kind: "off" } | { readonly kind: "on"; readonly card: string | null; readonly place: string }
  | { readonly kind: "offer"; readonly card: string; readonly offer: Offer };
const OFF: State = { kind: "off" };

export function usePickSave({ source, opener, back, closeSheet, palette, bottom, route, tiles, unnamedName, reachOf }: PickSaveArgs) {
  const [state, setState] = useState<State>(OFF);
  /** the unnamed section whose save window is open on the browse map (T1545) */
  const [reach, setReach] = useState<(Offer & { readonly key: string; readonly spanM: number | null }) | null>(null);
  /** each wait's number: an answer that comes back after its wait ended (cancelled, another started) is dropped */
  const wait = useRef(0);
  const routeNow = useRef(route);
  routeNow.current = route;
  const stop = useCallback(() => { wait.current += 1; setState(OFF); }, []);
  const cancel = useCallback(() => { SATELLITE_ASK.set(null); stop(); }, [stop]);

  // THE ONE TAP PATH (T1545): the tap on the map is the plain tap; it opens the card a tap opens. When a card other than the one
  // the wait began on is in front, the wait turns into that card's save offer (named water: its name; unnamed: its place's name)
  const card = cardKey(route);
  useEffect(() => {
    if (state.kind !== "on" || card === null || card === state.card) return;
    const mine = wait.current, f = waterFrame(route)!;
    pickMark("card shown");
    void (async () => {
      let name: string | null = null;
      if (f.item === null) name = f.tapSid !== null && unnamedName ? await unnamedName(f.tapSid) : null;
      else name = (f.tapSid !== null ? (await source.waterFor(f.tapSid))?.name : null) ?? (await source.water(f.item))?.name ?? null;
      return { item: f.item, sid: f.tapSid, at: f.at, name: name ?? PICK_SAVE_WORDS.unnamed } satisfies Offer;
    })().then((offer) => { pickMark("offer set"); if (wait.current === mine) setState({ kind: "offer", card, offer }); },
              (e) => { if (wait.current === mine) { reportFailure(e); cancel(); } });
  }, [state, card, route, source, unnamedName, cancel]);
  // the wait belongs to its place: another place stops it; and the offer to its card (a view change on the card keeps it)
  const place = placeKey(route);
  useEffect(() => {
    if (state.kind === "on" && place !== state.place && card === null) cancel();
    if (state.kind === "offer" && card !== state.card) cancel();
  }, [place, card, state, cancel]);
  useEffect(() => {
    if (state.kind === "off") return;
    const sub = AppState.addEventListener("change", (s) => { if (s !== "active") cancel(); });
    return () => sub.remove();
  }, [state.kind, cancel]);

  const saveNamed = useCallback((item: string) => {
    stop();
    pickMark("named save");
    const h = SATELLITE_HOME.get();
    if (h && h.item === item && onWaterMap(routeNow.current, item)) { SATELLITE_ASK.set(null); h.window(); return; }
    SATELLITE_ASK.set(item);
    // the ask is the water's only if its Map tab opens: not opened (overtaken, already in front elsewhere) or failed, it goes
    opener.item(item as ItemId, "map", null, false).then(
      (opened) => { if (!opened) SATELLITE_ASK.set(null); },
      (e) => { SATELLITE_ASK.set(null); reportFailure(e); });
  }, [opener, stop]);

  // an unnamed section: its window opens on the browse map, framed on the section, once the card is closed
  const reachWater = useMemo((): CorridorWater | null => !reach || reach.sid === null || !reach.at || !tiles ? null : {
    item: reach.key, name: reach.name, kind: "stream", sections: [reach.sid], partSids: [[reach.sid]],
    box: reachBox(reach.at, reach.spanM), tight: true,
    selected: [reach.sid], partBox: null, mouth: null, at: tiles }, [reach, tiles]);
  const rs = useCorridorSave(reachWater, palette);
  // the panel covers the foot of the browse map: the section is framed in what stays above it (both rings show)
  const [panelH, setPanelH] = useState(0);
  const { height: screenH } = useWindowDimensions();
  useEffect(() => { if (!rs.panel) setPanelH(0); }, [rs.panel]);
  const reached = useRef(false);
  useEffect(() => {
    if (!reachWater) { reached.current = false; return; }
    if (rs.panel) { if (!reached.current) pickMark("window drawn"); reached.current = true; }
    else if (reached.current) { reached.current = false; setReach(null); }   // the window closed: the reach is done with
  }, [reachWater, rs.panel]);
  const saveReach = useCallback((o: Offer) => {
    if (o.sid === null || !o.at || !reachOf) return;
    const mine = wait.current;
    void reachOf(o.sid).then((r) => {
      pickMark("place read");
      if (wait.current !== mine) return;
      stop();
      if (!r) { reportFailure(new Error("pick save: the release has no place for this section")); return; }
      const key = placeItem(r.place);
      SATELLITE_ASK.set(key);
      setReach({ ...o, key, spanM: r.spanM });
      closing.current = true;   // the card closes once the offer is gone (its back layer would take the Back)
    }, (e) => { reportFailure(e); });
  }, [stop, reachOf]);
  const closing = useRef(false);
  useEffect(() => { if (state.kind === "off" && closing.current) { closing.current = false; back(); } }, [state.kind, back]);

  const onSave = useCallback(() => {
    if (state.kind !== "offer") return;
    pickMark("save pressed");
    const o = state.offer;
    if (o.item !== null) saveNamed(o.item); else saveReach(o);
  }, [state, saveNamed, saveReach]);
  const onPick = useCallback(() => {
    SATELLITE_ASK.set(null);
    wait.current += 1;
    setReach(null);
    setState({ kind: "on", card: cardKey(routeNow.current), place: placeKey(routeNow.current) });
    closeSheet();
  }, [closeSheet]);

  return {
    onPick,
    card: state.kind === "off" ? null
      : <PickSaveCard palette={palette} offer={state.kind === "offer" ? { name: state.offer.name } : null} onSave={onSave} onCancel={cancel} bottom={bottom} />,
    panel: rs.panel ? <View pointerEvents="box-none" onLayout={(e) => setPanelH(Math.round(e.nativeEvent.layout.height))}
                            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>{rs.panel}</View> : null,
    map: reachWater ? { stretch: rs.stretch, lit: rs.lit, frame: rs.frame ? frameAbove(rs.frame, panelH > 0 ? panelH + Math.round(screenH * RING_ROOM) : 0, screenH) : null, key: reachWater.item } : null,
  };
}
