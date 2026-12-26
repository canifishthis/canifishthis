/**
 * (T200, owner 2026-12-23: "A: Switch in Stocked fish") THE ALERT SWITCH IN A LAKE'S STOCKED FISH. Under it, once pressed on: where to
 * manage it, or why the phone can show none. And the days the lake is closed: an alert is a call to go fishing. Draws nothing where the app has no notifications (the web).
 */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { closedYearLine, STOCK_ALERT_WORDS as W, type StockingFeed } from "@app/core";
import { useClosedYear, useNotifications, type StatusSource } from "@app/ui";
import type { WaterSource } from "@app/data";
import { AlertStatus } from "../AlertMe";
import { SwitchRow } from "../SwitchRow";
import { SPACE, type Palette } from "../theme";
import { Text } from "../Text";
import { TYPE } from "../type";

export interface StockAlertLake { readonly item: string; readonly name: string; readonly feed: StockingFeed; readonly source: WaterSource; readonly status: StatusSource | null }

export function StockAlertSwitch({ lake, palette }: { lake: StockAlertLake; palette: Palette }) {
  const n = useNotifications(), [pressed, setPressed] = useState(false);
  const [saved, setSaved] = useState(false);     // (T1995) the phone's own question is answered too: now the line under the switch is true
  const year = useClosedYear(lake.source, lake.status, n ? lake.item : null), closed = year ? closedYearLine(year) : null;
  const mine = n?.state.stocking.find((a) => a.item === lake.item), on = !!mine?.on;
  // turned on before the days were read: the alert gets them when they come
  const late = year !== undefined && !!mine && JSON.stringify(mine.closed) !== JSON.stringify(year);
  useEffect(() => { if (late) n?.setStockClosed(lake.item, year ?? null); }, [late]);
  if (!n) return null;
  return (
    <View style={{ gap: SPACE.s2 }}>
      <SwitchRow palette={palette} testID="stock-alert" first label={W.label} hint={W.hint} on={on}
                 onPress={() => { setPressed(true); setSaved(false);
                            void (on ? n.setStockAlertOn(lake.item, false) : n.putStockAlert({ item: lake.item, name: lake.name, ...(year !== undefined ? { closed: year } : {}) }, lake.feed)).then(() => setSaved(true)); }} />
      {closed && <Text testID="stock-alert-closed" style={{ ...TYPE.metaBold, color: palette.closed }}>{closed}</Text>}
      {(n.error || (on && (pressed || n.permission === "denied"))) && <AlertStatus n={n} palette={palette} aloud={saved} />}
    </View>
  );
}
