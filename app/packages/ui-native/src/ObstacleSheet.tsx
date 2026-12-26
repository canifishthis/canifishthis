/**
 * (T173) A TAPPED FISH OBSTACLE: what the mark is — its type or a dam's name, the water it is on, its height, when it was
 * surveyed or commissioned, and whose record it is. The words are `@app/core` `obstacleSheet`'s, whole; this draws them.
 * A bottom sheet at every width, like the other sheets that sit over the map: the mark stays visible above it.
 */
import { obstacleSheet } from "@app/core";
import { useUnits } from "@app/ui";
import { ObstacleIcon } from "./icons";
import { View } from "react-native";
import { Text } from "./Text";
import { Sheet } from "./Sheet";
import { LABEL_SCALE, TYPE } from "./type";
import { useCappedScale } from "./textScale";
import { GUTTER, type Palette } from "./theme";

export function ObstacleSheet({ props, palette, onClose }: {
  /** The tapped mark's tile properties; null: the sheet is down. */
  props: Readonly<Record<string, unknown>> | null; palette: Palette; onClose: () => void;
}) {
  const units = useUnits();
  const vm = props ? obstacleSheet(props, units) : null;
  const capped = useCappedScale();
  const scaled = capped > 1;
  const scale = Math.min(capped, LABEL_SCALE);   // (T1203) the label column grows with the text size (104 px at the default): a label is never broken
  return (
    <Sheet open={vm !== null} onClose={onClose} title={vm?.title ?? ""} sub={vm?.sub ?? null} palette={palette} scroll={scaled}   /* (T1203) taller than the window at a large text size: it scrolls under its title and Done; at the default size it is 0.9.0's */
           icon={props ? <ObstacleIcon type={props.type} ink={palette.ink} size={24} /> : undefined}>
      <View testID="obstacle-sheet" style={{ paddingHorizontal: scaled ? 20 - GUTTER : 20, paddingTop: 12, gap: 8 }}>
        {vm?.rows.map((r) => (
          <View key={r.label} style={{ flexDirection: "row", gap: 12 }}>
            <Text style={{ ...TYPE.small, color: palette.sub, width: 104 * scale, flexShrink: 0 }}>{r.label}</Text>
            <Text style={{ ...TYPE.body, color: palette.ink, flex: 1 }}>{r.value}</Text>
          </View>
        ))}
        <Text style={{ ...TYPE.small, color: palette.sub, paddingTop: 6 }}>{vm?.note ?? ""}</Text>
        <Text style={{ ...TYPE.small, color: palette.faint }}>{vm?.licence ?? ""}</Text>
      </View>
    </Sheet>
  );
}
