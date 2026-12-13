/**
 * (T1304, T1401; owner 2026-12-04 "A: 4th segment + Key chip") THE WATER CARD'S PICKER: the same Flow | Level | Change strip the
 * Conditions map has (`CONDITIONS_PICKER`; the card has no Temp), over the day control (`HorizonPicker`: Now · Forecast ▾). A card
 * opened from the map on Change has its way back in the same place: a tap on Flow is Flow on Now (`conditionsOptionPress`, core's
 * one rule).
 */
import { CONDITIONS_PICKER, conditionsOptionOn, conditionsOptionPress } from "@app/core";
import { flowLevelMode, type Horizon, type HorizonChipVM } from "@app/ui";
import { View } from "react-native";
import { CornerStrip } from "./CornerStrip";
import { HorizonPicker } from "./HorizonPicker";
import { SPACE, type Palette } from "./theme";

export function CardPicker({ palette, chips, horizon, quantity, onPick, onQuantity }: {
  palette: Palette; chips: readonly HorizonChipVM[];
  /** the held horizon: a day, or `"change"` */
  horizon: Horizon;
  /** the quantity the card shows; absent: the card cannot switch it, and the strip is not drawn */
  quantity?: "discharge" | "level"; onQuantity?: (q: "discharge" | "level") => void;
  onPick: (d: Horizon) => void;
}) {
  const at = { quantity: quantity ?? "discharge", horizon } as const;
  const strip = quantity !== undefined && onQuantity !== undefined;
  return (
    <View style={{ gap: SPACE.s2, alignItems: "flex-start", maxWidth: "100%" }}>
      {strip && (
        <CornerStrip palette={palette} testID="card-show" label={CONDITIONS_PICKER.label} radio
                     segments={CONDITIONS_PICKER.options.filter((o) => o.key !== "temperature" && !(o.key === "level" && flowLevelMode() === "c")).map((o) => ({
                       key: o.key, chip: o.chip, label: o.said, on: conditionsOptionOn(o.key, at),
                       onPress: () => {
                         const next = conditionsOptionPress(o.key, at);
                         if (next.quantity !== at.quantity && (next.quantity === "level" || next.quantity === "discharge")) onQuantity(next.quantity);
                         if (next.horizon !== at.horizon) onPick(next.horizon);
                       } }))} />
      )}
      <HorizonPicker palette={palette} testID="panel-horizons" coach="cond:horizons" chips={chips} onPick={onPick} />
    </View>
  );
}
