/**
 * (T1330, owner 2026-11-30: "a popup that says the new data is downloaded with Apply now and Later") THE POPUP ONCE NEW
 * DATA IS DOWNLOADED: one sentence, Apply now (the app restarts onto it, and opens again where the reader was) and Later,
 * in the app's own sheet (a centred dialog on a wide screen, as the app-update popup). Everything it says is core's
 * (`dataUpdatePopupVM`); when it is up is `@app/ui` `useDataUpdatePopup`'s. Closing it any way (Later, the scrim, back)
 * is Later: the bell's "Data update" row keeps it, and a return to the app from the background applies it.
 */
import { View } from "react-native";
import type { DataUpdatePopupVM } from "@app/core";
import { Button } from "./Button";
import { Sheet } from "./Sheet";
import { SPACE, type Palette } from "./theme";

export function DataUpdatePopup({ popup, palette, onApply, onDismiss }: {
  /** null: closed */
  popup: DataUpdatePopupVM | null;
  palette: Palette;
  onApply: () => void;
  onDismiss: () => void;
}) {
  const p = popup;
  return (
    <Sheet open={p !== null} onClose={onDismiss} title={p?.text ?? ""} sub={null} palette={palette} dialog>
      {p && (
        <View testID="data-update-popup" style={{ paddingTop: SPACE.s2, paddingBottom: SPACE.s2, gap: SPACE.s2 }}>
          <Button palette={palette} label={p.apply} onPress={onApply} testID="data-update-popup-apply" />
          <Button palette={palette} kind="ghost" label={p.later} onPress={onDismiss} testID="data-update-popup-later" />
        </View>
      )}
    </Sheet>
  );
}
