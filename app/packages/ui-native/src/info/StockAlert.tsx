/**
 * (T200, owner 2026-12-23: "A: Switch in Stocked fish") THE ALERT SWITCH IN A LAKE'S STOCKED FISH. Under it, once pressed on: where to
 * manage it, or why the phone can show none. Draws nothing where the app has no notifications (the web).
 */
import { useState } from "react";
import { View } from "react-native";
import { STOCK_ALERT_WORDS as W, type StockingFeed } from "@app/core";
import { useNotifications } from "@app/ui";
import { AlertStatus } from "../AlertMe";
import { SwitchRow } from "../SwitchRow";
import { SPACE, type Palette } from "../theme";

export interface StockAlertLake { readonly item: string; readonly name: string; readonly feed: StockingFeed }

export function StockAlertSwitch({ lake, palette }: { lake: StockAlertLake; palette: Palette }) {
  const n = useNotifications(), [pressed, setPressed] = useState(false);
  const [saved, setSaved] = useState(false);     // (T1995) the phone's own question is answered too: now the line under the switch is true
  if (!n) return null;
  const on = n.state.stocking.some((a) => a.item === lake.item && a.on);
  return (
    <View style={{ gap: SPACE.s2 }}>
      <SwitchRow palette={palette} testID="stock-alert" first label={W.label} hint={W.hint} on={on}
                 onPress={() => { setPressed(true); setSaved(false);
                            void (on ? n.setStockAlertOn(lake.item, false) : n.putStockAlert(lake, lake.feed)).then(() => setSaved(true)); }} />
      {(n.error || (on && (pressed || n.permission === "denied" || n.kindsOff.includes("stocking")))) && <AlertStatus n={n} palette={palette} aloud={saved} kind="stocking" />}
    </View>
  );
}
