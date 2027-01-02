/**
 * (T2169, owner 2027-01-01 "a drop down that opens then you select model like windy. So it doesn't get bigger", then "C: compare the days")
 * WHICH RIVER FORECAST THE DAYS ARE FROM: one line that names it, and a list with a row for each forecast and its colours for the next seven days.
 *
 * On a WATER'S PAGE the line opens its list in place; on the Conditions map the list opens in the map's card (T2198). What the rows say is core's
 * (`forecastFromVM`); no control at all where the feed offers nothing to pick (`useForecastFrom`).
 */
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { BASIN_DAYS_WORDS, FORECAST_FROM_WORDS as W, forecastFromName, OWN_MODEL, type ForecastFromRow } from "@app/core";
import { useForecastFromList, type ForecastFrom as Choice } from "@app/ui";
import { Badge } from "./Badge";
import { Icon } from "./icons";
import { Pressable } from "./Pressable";
import { hitProps, MIN_HIT } from "./regs/hit";
import { PartPending } from "./regs/NetWaiting";
import { Text } from "./Text";
import { useScaleUpTo } from "./textScale";
import { FORECAST_PALE_ALPHA, laid, SPACE, type Palette } from "./theme";
import { LABEL_PROPS, LABEL_SCALE, TYPE } from "./type";

/** "RIFFLE" and its badge, in bold (the widest name), with the gap to the first day, px at normal text */
const NAME_W = 124;
/** the widest the list grows on a tablet or a desktop */
const LIST_W = 380;
const CELL_H = 22;
/** between two days: the cells read as one row */
const CELL_GAP = 2;
/** a day's letters ("We", the widest pair: 17.2), px at normal text, and what stands beside the names and the days in a row */
const DAY_W = 18;
const ROW_ROOM = 2 * SPACE.s3 + 6 * CELL_GAP;

function Day({ day, palette }: { day: ForecastFromRow["days"][number]; palette: Palette }) {
  const colour = day.band === null ? null : palette.band[day.band];
  return <View style={{ flex: 1, height: CELL_H, borderWidth: 1.5, borderColor: colour ?? palette.line2, borderStyle: colour && !day.unsure ? "solid" : "dashed",
                        backgroundColor: colour === null ? "transparent" : day.unsure ? laid(colour, palette.card, FORECAST_PALE_ALPHA) : colour }} />;
}

/** the rows alone: on the Conditions map's card they open in the card itself (T2198) */
export function ForecastFromList({ from, palette, onPicked, where }: { from: Choice; palette: Palette; onPicked: () => void; /** (T2213) on the map: the one area whose days these are, whatever else is in view */ where?: string }) {
  const { list, again } = useForecastFromList(from);
  // (T2214, jasij 2027-01-02, "A: text stops growing") past a label's size the names took the room of the seven days, whose letters ran into each other
  // A narrow phone's list stops a little sooner, where the names and the seven days still fit side by side (360 wide: "Mo" and "We" came out as "…")
  const window = useWindowDimensions().width, [own, setOwn] = useState<number | null>(null);
  const cap = Math.min(LABEL_SCALE, Math.max(1, ((own ?? window) - ROW_ROOM) / (NAME_W + 7 * DAY_W)));
  const name = { width: Math.round(NAME_W * useScaleUpTo(cap)) }, words = { ...LABEL_PROPS, maxFontSizeMultiplier: cap };
  if (list.state !== "ready")
    return <View style={{ paddingHorizontal: SPACE.s3 }}><PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state={list.state === "failed" ? "failed" : "loading"} onRetry={again} testID="forecast-from-pending" /></View>;
  return (
    <View testID="forecast-from-list" onLayout={(e) => setOwn(e.nativeEvent.layout.width)} accessibilityRole="radiogroup" accessibilityLabel={where ? `${W.from}, ${where}` : W.from}>
      {where && <Text testID="forecast-from-where" style={{ ...TYPE.bodyStrong, color: palette.ink, paddingHorizontal: SPACE.s3, paddingTop: SPACE.s2 }}>{where}</Text>}
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: SPACE.s3, paddingTop: SPACE.s2, paddingBottom: SPACE.s1 }}>
        <Text {...words} style={{ ...TYPE.metaBold, color: palette.sub, ...name }}>{W.from}</Text>
        <View style={{ flex: 1, flexDirection: "row", columnGap: CELL_GAP }}>{list.value.heads.map((d) => <Text key={d} {...words} style={{ ...TYPE.caption, color: palette.sub, flex: 1, textAlign: "center" }}>{d}</Text>)}</View>
      </View>
      {list.value.rows.map((r) => (
        <Pressable key={r.name} testID={`forecast-from-${r.name}`} accessibilityRole="radio" aria-checked={r.on} accessibilityLabel={r.label} {...hitProps({ w: LIST_W, h: MIN_HIT })}
                   onPress={() => { onPicked(); from.pick(r.model); }}
                   style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", paddingHorizontal: SPACE.s3, borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: r.on ? palette.tint : palette.card }}>
          {r.on && <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, backgroundColor: palette.accent }} />}
          <View style={{ ...name, flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
            <Text {...words} style={{ ...(r.on ? TYPE.regsBodyBold : TYPE.regsBody), color: palette.ink }}>{r.name}</Text>
            {r.beta && <Badge palette={palette} label={W.beta} />}
          </View>
          <View style={{ flex: 1, flexDirection: "row", columnGap: CELL_GAP }}>{r.days.map((d, i) => <Day key={list.value.heads[i]} day={d} palette={palette} />)}</View>
        </Pressable>
      ))}
    </View>
  );
}

/** the line, and its list while it is open */
export function ForecastFromLine({ from, palette, soft = false }: { from: Choice; palette: Palette; /** (T2196) on the river and gauge cards: a field as wide as the card */ soft?: boolean }) {
  const [open, setOpen] = useState(false);
  const shut = () => setOpen(false), name = forecastFromName(from.use ?? from.here?.first ?? null);
  return (
    <View>
      <Pressable testID="forecast-from" accessibilityRole="button" accessibilityLabel={`${W.from} ${name}`} aria-expanded={open} onPress={() => setOpen(!open)} {...hitProps({ w: 96, h: soft ? MIN_HIT : 28 })}
                 style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s1, minHeight: soft ? MIN_HIT : 28,
                          ...(soft ? { paddingHorizontal: SPACE.s3, borderWidth: 1, borderColor: palette.ink, borderRadius: palette.r.box } : { alignSelf: "flex-start" }) }}>
        <Text style={{ ...TYPE.meta, color: palette.sub }}>{W.from}</Text>
        <Text style={{ ...TYPE.metaBold, color: palette.ink, ...(soft ? { flex: 1 } : null) }}>{name}</Text>
        <Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={16} />
      </Pressable>
      {open && (
        <View style={{ marginVertical: SPACE.s2, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink, ...(soft ? null : palette.lift) }}>
          <ForecastFromList from={from} palette={palette} onPicked={shut} />
        </View>
      )}
    </View>
  );
}

/** (T2196) one gauge's forecast with nothing to pick beside it: its name alone, in the line's place */
export function ForecastFromName({ model, palette }: { model: string; palette: Palette }) {
  return <Text testID="forecast-name" style={{ ...TYPE.meta, color: palette.sub }}>{`${W.from} ${forecastFromName(model)}`}</Text>;
}

/** under an answer read from the app's own forecast: what it is, and to check the river. `model`: the forecast drawn */
export function OwnForecastNote({ model, palette }: { model: string | null | undefined; palette: Palette }) {
  return model === OWN_MODEL ? <Text testID="own-forecast-note" style={{ ...TYPE.meta, color: palette.ink, marginTop: SPACE.s2 }}>{W.ownNote}</Text> : null;
}
