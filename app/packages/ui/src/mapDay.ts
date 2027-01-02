/**
 * THE ONE DAY THE READER PICKED for the map and the water pages (the Shell's `mapDay`; null = today), and how it ages.
 *
 * (T2092) A DAY PICKED AHEAD IS TODAY ONCE IT COMES, as on Conditions (`horizonOf`, T1956): the state is the day and the B.C. day it was
 * picked on, and what is shown is worked out from today. Kept as picked, December 31 was still shown on January 1, with waters that had
 * closed drawn open. A day gone by that was picked on purpose stays.
 */
import { useCallback, useState } from "react";
import { bcToday, wallIso } from "@app/core";
import { horizonOf } from "./panel/horizon";
import type { AddressState } from "./startLink";
import { useBcToday } from "./today";

/** A picked day (null: today), and the B.C. day it was picked on ("YYYY-MM-DD"). */
interface HeldDay { readonly day: Date | null; readonly on: string }
const heldDay = (day: Date | null): HeldDay => ({ day, on: wallIso(bcToday()) });

/** The day a pick shows on `today`: null (today) once a day that was not yet over when it was picked has come. */
function dayOf({ day, on }: HeldDay, today: string): Date | null {
  if (day === null) return null;
  const picked = wallIso(day);
  return picked >= on && picked <= today ? null : day;
}

/** The day state the Shell holds: every surface reads the first and moves it with the second. */
export function useMapDay(initial: Date | null): readonly [Date | null, (d: Date | null) => void] {
  const today = useBcToday();
  const [held, hold] = useState(() => heldDay(initial));
  const pick = useCallback((d: Date | null) => hold(heldDay(d)), []);
  return [dayOf(held, wallIso(today)), pick];
}

/**
 * The Shell's last address (`onAddress`), kept outside React for a screen Android builds again and for the note of a restart. Both may
 * come days later with no Shell to tell the change, so it is aged where it is read: the day and the Conditions horizon alike.
 */
export function createAddressHold(): { hold(a: AddressState): void; read(): AddressState | null } {
  let held: { readonly day: HeldDay; readonly horizon: AddressState["horizon"]; readonly facts?: AddressState["facts"] } | null = null;
  return {
    hold: (a) => { held = { day: heldDay(a.day), horizon: a.horizon, ...(a.facts ? { facts: a.facts } : {}) }; },
    read: () => {
      if (held === null) return null;
      const today = wallIso(bcToday());
      return { day: dayOf(held.day, today), horizon: horizonOf({ picked: held.horizon, on: held.day.on }, today), ...(held.facts ? { facts: held.facts } : {}) };
    },
  };
}
