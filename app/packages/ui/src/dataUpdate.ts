/**
 * (T1330, owner 2026-11-30) THE DOWNLOADED-DATA POPUP's state: up while the update service holds a staged release
 * (`phase: "ready"`) the reader has not put off, and nothing else holds it back (`held`: the first-run notice, the
 * walkthrough, a sheet or page up, the app-update popup — the Shell's word). "Apply now" is the app's restart onto it
 * (the caller's); "Later" puts off THIS release until a newer one is staged (core `dataUpdatePopupVM`). The bell's "Data
 * update" row keeps it either way, and a return to the app from the background applies it.
 */
import { useCallback, useState } from "react";
import { dataUpdatePopupVM, type DataUpdatePopupVM, type UpdateReleaseInput } from "@app/core";

export function useDataUpdatePopup(release: { readonly phase: UpdateReleaseInput["phase"]; readonly target: string | null } | null,
                                   held: boolean): { popup: DataUpdatePopupVM | null; later: () => void } {
  const [putOff, setPutOff] = useState<string | null>(null);
  const target = release?.target ?? null;
  const later = useCallback(() => setPutOff(target), [target]);
  const popup = dataUpdatePopupVM(release, putOff);
  return { popup: held ? null : popup, later };
}
