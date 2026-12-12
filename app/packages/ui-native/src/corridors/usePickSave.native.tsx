/** (T1540) See `./usePickSave.d.ts`. */
import { reportFailure } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { useCallback, useEffect, useState } from "react";
import { PickSaveCard } from "./PickSave";
import { PICK_SAVE } from "./pickWait";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import type { PickSaveArgs } from "./usePickSave";

export function usePickSave({ source, opener, closeSheet, palette, bottom }: PickSaveArgs) {
  const [state, setState] = useState<"off" | "on" | "noName">("off");
  const save = useCallback((item: string) => {
    setState("off");
    const h = SATELLITE_HOME.get();
    if (h && h.item === item) { h.window(); return; }
    SATELLITE_ASK.set(item);
    opener.item(item as ItemId, "map", null, false).catch(reportFailure);
  }, [opener]);
  // while waiting the map's tap comes here: a named water's window opens; an unnamed stream says so and the wait goes on
  useEffect(() => {
    if (state === "off") { PICK_SAVE.set(null); return; }
    PICK_SAVE.set((sid) => {
      source.waterFor(sid as SectionId).then((w) => { if (w) save(w.item); else setState("noName"); }, reportFailure);
    });
    return () => PICK_SAVE.set(null);
  }, [state, save, source]);
  const onPick = useCallback(() => { closeSheet(); setState("on"); }, [closeSheet]);
  const cancel = useCallback(() => setState("off"), []);
  return {
    onPick,
    card: state === "off" ? null : <PickSaveCard palette={palette} state={state} onCancel={cancel} bottom={bottom} />,
  };
}
