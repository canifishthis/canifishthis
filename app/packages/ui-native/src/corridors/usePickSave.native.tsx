/** (T1540, T1545) See `./usePickSave.d.ts`. */
import { reportFailure } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { placeKey, waterFrame, type LatLon, type Route } from "@app/ui";
import { reachKey } from "@app/ui/reachMap";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { PickSaveCard } from "./PickSave";
import { PICK_SAVE } from "./pickWait";
import { pickMark } from "./pickMark";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import type { PickSaveArgs } from "./usePickSave";

/**
 * The water's Map view is in front: the open water's own window can open there at once. A named water's frame holds its item;
 * an unnamed reach's holds none (its page is the tapped section's) and is kept under its place key, so a `place:` key matches
 * the unnamed frame in front (the caller has checked that the Map in front is this very reach's: `SATELLITE_HOME.item`).
 */
const onWaterMap = (r: Route, item: string) => {
  const f = waterFrame(r);
  const same = f !== null && (f.item === item || (f.item === null && item.startsWith("place:")));
  return r.mode === "water" && !r.spot && same && f.view === "map";
};

type State = { readonly kind: "off" } | { readonly kind: "on"; readonly place: string };
const OFF: State = { kind: "off" };

export function usePickSave({ source, opener, closeSheet, bottom, palette, route, reachOf }: PickSaveArgs) {
  const [state, setState] = useState<State>(OFF);
  /** each wait's number: an answer that comes back after its wait ended (cancelled, another started) is dropped */
  const wait = useRef(0);
  /** a tap is being read: later taps of the same wait are dropped (a double tap saves once) */
  const taking = useRef(false);
  const routeNow = useRef(route);
  routeNow.current = route;
  const stop = useCallback(() => { wait.current += 1; taking.current = false; setState(OFF); }, []);
  const cancel = useCallback(() => { SATELLITE_ASK.set(null); stop(); }, [stop]);

  /** The save window of a water's Map: its own, at once when that Map is in front, else asked for and its Map tab opened. */
  const save = useCallback((key: string, open: () => Promise<boolean>) => {
    stop();
    const h = SATELLITE_HOME.get();
    if (h && h.item === key && onWaterMap(routeNow.current, key)) { SATELLITE_ASK.set(null); h.window(); return; }
    SATELLITE_ASK.set(key);
    // the ask is the water's only if its Map tab opens: not opened (overtaken, already in front elsewhere) or failed, it goes
    open().then((opened) => { if (!opened) SATELLITE_ASK.set(null); }, (e) => { SATELLITE_ASK.set(null); reportFailure(e); });
  }, [stop]);

  // THE ONE TAP PATH (T1545): the map's own press finds what was tapped, as a plain tap does (a named water, or an unnamed
  // section), then hands it here instead of opening a card (`pickWait`). The stream's own page opens on its Map tab with the save
  // window there, named or not (owner 2026-12-13: "unnamed streams the same as original").
  const waiting = state.kind === "on";
  useEffect(() => {
    if (!waiting) { PICK_SAVE.set(null); return; }
    const mine = wait.current;
    PICK_SAVE.set((sid: number, at: LatLon | null) => {
      if (taking.current || !Number.isFinite(sid)) return;
      taking.current = true;
      void (async () => {
        const w = await source.waterFor(sid as SectionId);
        if (wait.current !== mine) return;
        pickMark("water-read");
        // (T1922) a stream's stretch outside B.C. is no part of it: the wait goes on
        if (await opener.outside((w?.item ?? null) as ItemId | null, sid as SectionId)) { taking.current = false; return; }
        if (wait.current !== mine) return;
        if (w) { pickMark("named-save"); save(w.item, () => opener.item(w.item as ItemId, "map", null, false).then(Boolean)); return; }
        // an unnamed section: kept under its durable PLACE (AGENTS rule 5), its page opened on its Map by the same tap
        if (!at || !reachOf) { taking.current = false; return; }   // no point to frame on: the wait goes on
        const r = await reachOf(sid as SectionId);
        pickMark("place-read");
        if (wait.current !== mine) return;
        if (!r) { stop(); reportFailure(new Error("pick save: the release has no place for this section")); return; }
        save(reachKey(r.place), () => opener.tap(sid as SectionId, at, "map"));
      })().catch((e) => { if (wait.current === mine) { taking.current = false; reportFailure(e); cancel(); } });
    });
    return () => PICK_SAVE.set(null);
  }, [waiting, source, opener, reachOf, cancel, save, stop]);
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
    setState({ kind: "on", place: placeKey(routeNow.current) });
    closeSheet();
  }, [closeSheet]);

  return {
    onPick,
    card: state.kind === "off" ? null : <PickSaveCard palette={palette} onCancel={cancel} bottom={bottom} />,
  };
}
