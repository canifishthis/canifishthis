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
import { PICK_SAVE } from "./pickWait";
import type { PickSaveArgs } from "./usePickSave";
import { useCorridorSave, type CorridorWater } from "./useCorridorSave";
import { frameAbove } from "./growingRead";
import { pickMark } from "./pickMark";

/** The water's Map view is in front: the open water's own window can open there at once. */
const onWaterMap = (r: Route, item: string) => {
  const f = waterFrame(r);
  return r.mode === "water" && !r.spot && f !== null && f.item === item && f.view === "map";
};

/** What a tap found (T1545): the unnamed section, where it was tapped, and its name (a named water needs only its item). */
type Offer = { readonly sid: SectionId; readonly at: LatLon | null; readonly name: string };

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

type State = { readonly kind: "off" } | { readonly kind: "on"; readonly place: string };
const OFF: State = { kind: "off" };

export function usePickSave({ source, opener, closeSheet, palette, bottom, route, tiles, unnamedName, reachOf }: PickSaveArgs) {
  const [state, setState] = useState<State>(OFF);
  /** the unnamed section whose save window is open on the browse map (T1545) */
  const [reach, setReach] = useState<(Offer & { readonly key: string; readonly spanM: number | null }) | null>(null);
  /** each wait's number: an answer that comes back after its wait ended (cancelled, another started) is dropped */
  const wait = useRef(0);
  /** a tap is being read: later taps of the same wait are dropped (a double tap saves once) */
  const taking = useRef(false);
  const routeNow = useRef(route);
  routeNow.current = route;
  const stop = useCallback(() => { wait.current += 1; taking.current = false; setState(OFF); }, []);
  const cancel = useCallback(() => { SATELLITE_ASK.set(null); stop(); }, [stop]);

  const saveNamed = useCallback((item: string) => {
    stop();
    pickMark("named-save");
    const h = SATELLITE_HOME.get();
    if (h && h.item === item && onWaterMap(routeNow.current, item)) { SATELLITE_ASK.set(null); h.window(); return; }
    SATELLITE_ASK.set(item);
    // the ask is the water's only if its Map tab opens: not opened (overtaken, already in front elsewhere) or failed, it goes
    opener.item(item as ItemId, "map", null, false).then(
      (opened) => { if (!opened) SATELLITE_ASK.set(null); },
      (e) => { SATELLITE_ASK.set(null); reportFailure(e); });
  }, [opener, stop]);

  // an unnamed section: its window opens on the browse map, framed on the section
  const reachWater = useMemo((): CorridorWater | null => !reach || !reach.at || !tiles ? null : {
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
    if (rs.panel) { if (!reached.current) pickMark("window-drawn"); reached.current = true; }
    else if (reached.current) { reached.current = false; setReach(null); }   // the window closed: the reach is done with
  }, [reachWater, rs.panel]);
  const saveReach = useCallback((o: Offer) => {
    if (!o.at || !reachOf) { taking.current = false; return; }
    const mine = wait.current;
    void reachOf(o.sid).then((r) => {
      pickMark("place-read");
      if (wait.current !== mine) return;
      stop();
      if (!r) { reportFailure(new Error("pick save: the release has no place for this section")); return; }
      const key = placeItem(r.place);
      SATELLITE_ASK.set(key);
      setReach({ ...o, key, spanM: r.spanM });
    }, (e) => { reportFailure(e); });
  }, [stop, reachOf]);
  // THE ONE TAP PATH (T1545): the map's own press finds what was tapped, as a plain tap does (a named water, or an unnamed
  // section), then hands it here instead of opening a card (`pickWait`). Its save window opens at once (owner 2026-12-13).
  const waiting = state.kind === "on";
  useEffect(() => {
    if (!waiting) { PICK_SAVE.set(null); return; }
    const mine = wait.current;
    PICK_SAVE.set((sid, at) => {
      if (taking.current || !Number.isFinite(sid)) return;
      taking.current = true;
      void (async () => {
        const w = await source.waterFor(sid as SectionId);
        if (wait.current !== mine) return;
        pickMark("water-read");
        if (w) { saveNamed(w.item); return; }
        const name = unnamedName ? await unnamedName(sid as SectionId) : null;
        pickMark("name-read");
        if (wait.current === mine) saveReach({ sid: sid as SectionId, at, name: name ?? PICK_SAVE_WORDS.unnamed });
      })().catch((e) => { if (wait.current === mine) { taking.current = false; reportFailure(e); cancel(); } });
    });
    return () => PICK_SAVE.set(null);
  }, [waiting, source, unnamedName, cancel, saveNamed, saveReach]);
  // the wait belongs to its place: another place stops it
  const place = placeKey(route);
  useEffect(() => {
    if (state.kind === "on" && place !== state.place) cancel();
  }, [place, state, cancel]);
  useEffect(() => {
    if (state.kind === "off") return;
    const sub = AppState.addEventListener("change", (s) => { if (s !== "active") cancel(); });
    return () => sub.remove();
  }, [state.kind, cancel]);

  const onPick = useCallback(() => {
    SATELLITE_ASK.set(null);
    wait.current += 1; taking.current = false;
    setReach(null);
    setState({ kind: "on", place: placeKey(routeNow.current) });
    closeSheet();
  }, [closeSheet]);

  return {
    onPick,
    card: state.kind === "off" ? null : <PickSaveCard palette={palette} onCancel={cancel} bottom={bottom} />,
    panel: rs.panel ? <View pointerEvents="box-none" onLayout={(e) => setPanelH(Math.round(e.nativeEvent.layout.height))}
                            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>{rs.panel}</View> : null,
    map: reachWater ? { stretch: rs.stretch, lit: rs.lit, frame: rs.frame ? frameAbove(rs.frame, panelH > 0 ? panelH + Math.round(screenH * RING_ROOM) : 0, screenH) : null, key: reachWater.item } : null,
  };
}
