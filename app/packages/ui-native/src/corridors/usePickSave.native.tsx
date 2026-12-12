/** (T1540) See `./usePickSave.d.ts`. */
import { reportFailure } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import type { Route } from "@app/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { PickSaveCard } from "./PickSave";
import { PICK_SAVE } from "./pickWait";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import type { PickSaveArgs } from "./usePickSave";

/**
 * Where the reader is, as far as the wait cares: a browse tab, or the water frame in front and its view. The wait belongs to
 * the place it started on; any other place stops it (a tab, a water opened another way, a spot, a gauge page).
 */
export function pickPlace(r: Route): string {
  if (r.mode === "gauge") return `gauge:${r.station}`;
  if (r.mode === "browse") return `browse:${r.tab}:${r.spot ?? ""}:${r.adding ? "add" : ""}`;
  const f = r.stack[r.stack.length - 1]!;
  return `water:${f.item ?? ""}:${f.view}:${r.spot ?? ""}`;
}

/** The water's Map view is in front: the open water's own window can open there at once. */
const onWaterMap = (r: Route, item: string) => {
  if (r.mode !== "water" || r.spot) return false;
  const f = r.stack[r.stack.length - 1]!;
  return f.item === item && f.view === "map";
};

export function usePickSave({ source, opener, closeSheet, palette, bottom, route }: PickSaveArgs) {
  const [state, setState] = useState<"off" | "on" | "noName">("off");
  /** each wait's number: an answer that comes back after its wait ended (cancelled, another started) is dropped */
  const wait = useRef(0);
  /** a tap is being read: later taps of the same wait are dropped (a double tap opens once) */
  const taking = useRef(false);
  const routeNow = useRef(route);
  routeNow.current = route;
  const stop = useCallback(() => { wait.current += 1; taking.current = false; setState("off"); }, []);
  const cancel = useCallback(() => { SATELLITE_ASK.set(null); stop(); }, [stop]);

  const save = useCallback((item: string) => {
    stop();
    const h = SATELLITE_HOME.get();
    if (h && h.item === item && onWaterMap(routeNow.current, item)) { SATELLITE_ASK.set(null); h.window(); return; }
    SATELLITE_ASK.set(item);
    // the ask is the water's only if its Map tab opens: not opened (overtaken, already in front elsewhere) or failed, it goes
    opener.item(item as ItemId, "map", null, false).then(
      (opened) => { if (!opened) SATELLITE_ASK.set(null); },
      (e) => { SATELLITE_ASK.set(null); reportFailure(e); });
  }, [opener, stop]);
  // while waiting the map's tap comes here: a named water's window opens; an unnamed stream says so and the wait goes on
  const waiting = state !== "off";
  useEffect(() => {
    if (!waiting) { PICK_SAVE.set(null); return; }
    const mine = wait.current;
    PICK_SAVE.set((sid) => {
      if (taking.current || !Number.isFinite(sid)) return;
      taking.current = true;
      source.waterFor(sid as SectionId).then((w) => {
        if (wait.current !== mine) return;
        taking.current = false;
        if (w) save(w.item); else setState("noName");
      }, (e) => { if (wait.current === mine) taking.current = false; reportFailure(e); });
    });
    return () => PICK_SAVE.set(null);
  }, [waiting, save, source]);
  // the wait belongs to its place: a route or tab change, or the app going to the background, stops it
  const place = pickPlace(route);
  const startedAt = useRef(place);
  useEffect(() => { if (waiting && place !== startedAt.current) cancel(); }, [place, waiting, cancel]);
  useEffect(() => {
    if (!waiting) return;
    const sub = AppState.addEventListener("change", (s) => { if (s !== "active") cancel(); });
    return () => sub.remove();
  }, [waiting, cancel]);

  const onPick = useCallback(() => {
    SATELLITE_ASK.set(null);
    wait.current += 1; taking.current = false;
    startedAt.current = pickPlace(routeNow.current);
    closeSheet(); setState("on");
  }, [closeSheet]);
  return {
    onPick,
    card: waiting ? <PickSaveCard palette={palette} state={state === "noName" ? "noName" : "on"} onCancel={cancel} bottom={bottom} /> : null,
  };
}
