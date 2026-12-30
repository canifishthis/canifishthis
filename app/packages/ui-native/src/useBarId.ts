/**
 * (T2155) THE ID THAT JOINS A TEXT FIELD TO ITS iPHONE KEYBOARD BAR IS NEW EACH TIME THE FIELD OPENS. React Native 0.88 hands the native
 * view of a field that went away to the next one, with its `inputAccessoryViewID` wiped but its last props kept
 * (`RCTTextInputComponentView prepareForRecycle`): a field that names the SAME id again reads as unchanged, the id is never set, and the bar
 * finds no field (`RCTInputAccessoryComponentView didMoveToWindow`). So the second "Add a visit" had no Save above its keyboard.
 *
 * `useBarId("add-save-bar")` → "add-save-bar.7": the field's `inputAccessoryViewID` and the bar's `id`. `opened`: what turns when a field of
 * a page that stays opens again (`editing`). `barName` gives the fixed part back, for test ids.
 */
import { useMemo } from "react";

let opens = 0;

export function useBarId(name: string, opened?: unknown): string {
  return useMemo(() => `${name}.${++opens}`, [name, opened]);
}

export const barName = (id: string): string => id.replace(/\.\d+$/, "");
