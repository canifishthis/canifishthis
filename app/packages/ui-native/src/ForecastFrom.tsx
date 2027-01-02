/**
 * (T2169, owner 2027-01-01 "a drop down that opens then you select model like windy. So it doesn't get bigger", then "C: compare the days")
 * WHICH RIVER FORECAST THE DAYS ARE FROM: one line that names it, and a list with a row for each forecast and its colours for the next seven days.
 *
 * On the MAP the line stands in the days' own key line, so the foot keeps its height, and the list opens up over the days (`over`): in a
 * Modal, since a phone gives no press to what stands outside its parent, and the one back and a press beside it close it. On a WATER'S PAGE
 * it opens in place. What the rows say is core's (`forecastFromVM`); no control at all where the feed offers nothing to pick (`useForecastFrom`).
 */
import { useRef, useState } from "react";
import { Modal, ScrollView, useWindowDimensions, View } from "react-native";
import { BASIN_DAYS_WORDS, FORECAST_FROM_WORDS as W, forecastFromName, OWN_MODEL, type ForecastFromRow } from "@app/core";
import { useBackLayer, useForecastFromList, type ForecastFrom as Choice } from "@app/ui";
import { Badge } from "./Badge";
import { measure, type Measurable, type Rect } from "./coachScroll";
import { Icon } from "./icons";
import { ModalBack } from "./ModalBack";
import { Pressable } from "./Pressable";
import { hitProps, MIN_HIT } from "./regs/hit";
import { PartPending } from "./regs/NetWaiting";
import { Text } from "./Text";
import { useCappedScale } from "./textScale";
import { FORECAST_PALE_ALPHA, laid, SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

/** "RIFFLE" and its badge, in bold (the widest name), with the gap to the first day, px at normal text */
const NAME_W = 124;
/** the widest the list grows on a tablet or a desktop */
const LIST_W = 380;
const CELL_H = 22;
/** between two days: the cells read as one row */
const CELL_GAP = 2;

function Day({ day, palette }: { day: ForecastFromRow["days"][number]; palette: Palette }) {
  const colour = day.band === null ? null : palette.band[day.band];
  return <View style={{ flex: 1, height: CELL_H, borderWidth: 1.5, borderColor: colour ?? palette.line2, borderStyle: colour && !day.unsure ? "solid" : "dashed",
                        backgroundColor: colour === null ? "transparent" : day.unsure ? laid(colour, palette.card, FORECAST_PALE_ALPHA) : colour }} />;
}

function List({ from, palette, onPicked }: { from: Choice; palette: Palette; onPicked: () => void }) {
  const { list, again } = useForecastFromList(from);
  const name = { width: Math.round(NAME_W * useCappedScale()) };
  if (list.state !== "ready")
    return <View style={{ paddingHorizontal: SPACE.s3 }}><PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state={list.state === "failed" ? "failed" : "loading"} onRetry={again} testID="forecast-from-pending" /></View>;
  return (
    <View testID="forecast-from-list" accessibilityRole="radiogroup" accessibilityLabel={W.from}>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: SPACE.s3, paddingTop: SPACE.s2, paddingBottom: SPACE.s1 }}>
        <Text style={{ ...TYPE.metaBold, color: palette.sub, ...name }}>{W.from}</Text>
        <View style={{ flex: 1, flexDirection: "row", columnGap: CELL_GAP }}>{list.value.heads.map((d) => <Text key={d} numberOfLines={1} style={{ ...TYPE.caption, color: palette.sub, flex: 1, textAlign: "center" }}>{d}</Text>)}</View>
      </View>
      {list.value.rows.map((r) => (
        <Pressable key={r.name} testID={`forecast-from-${r.name}`} accessibilityRole="radio" aria-checked={r.on} accessibilityLabel={r.label} {...hitProps({ w: LIST_W, h: MIN_HIT })}
                   onPress={() => { onPicked(); from.pick(r.model); }}
                   style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", paddingHorizontal: SPACE.s3, borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: r.on ? palette.tint : palette.card }}>
          {r.on && <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, backgroundColor: palette.accent }} />}
          <View style={{ ...name, flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
            <Text style={{ ...(r.on ? TYPE.regsBodyBold : TYPE.regsBody), color: palette.ink }}>{r.name}</Text>
            {r.beta && <Badge palette={palette} label={W.beta} />}
          </View>
          <View style={{ flex: 1, flexDirection: "row", columnGap: CELL_GAP }}>{r.days.map((d, i) => <Day key={list.value.heads[i]} day={d} palette={palette} />)}</View>
        </Pressable>
      ))}
    </View>
  );
}

/** the list over the map: its foot on the line that opened it (`at`), as tall as the window lets it be, scrolling past that */
function Over({ at, from, palette, onClose }: { at: Rect; from: Choice; palette: Palette; onClose: () => void }) {
  const requestClose = useBackLayer(true, onClose);
  const { width } = useWindowDimensions();
  return (
    <Modal transparent animationType="none" statusBarTranslucent onRequestClose={requestClose} aria-label={W.from}>
      <ModalBack onBack={requestClose}>
        <Pressable {...hitProps({ w: 320, h: 200 })} testID="forecast-from-scrim" aria-hidden onPress={requestClose} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} />
        <View pointerEvents="box-none" style={{ height: Math.max(0, at.y - SPACE.s1), paddingTop: SPACE.s4, justifyContent: "flex-end" }}>
          <View accessibilityViewIsModal style={{ marginLeft: at.x, width: Math.min(LIST_W, width - at.x - SPACE.s3), flexShrink: 1, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink, ...palette.lift }}>
            <ScrollView style={{ flexGrow: 0 }}><List from={from} palette={palette} onPicked={onClose} /></ScrollView>
          </View>
        </View>
      </ModalBack>
    </Modal>
  );
}

/** the line, and its list while it is open */
export function ForecastFromLine({ from, palette, over = false, soft = false }: { from: Choice; palette: Palette; /** on the map: the list opens over the days */ over?: boolean; /** (T2187) on the river and gauge cards: a field as wide as the card */ soft?: boolean }) {
  const line = useRef<Measurable | null>(null);
  const [open, setOpen] = useState<true | Rect | null>(null);
  const shut = () => setOpen(null), name = forecastFromName(from.use ?? from.here?.first ?? null);
  const press = () => {
    if (open) { shut(); return; }
    if (!over) { setOpen(true); return; }
    void measure(line.current).then((at) => { if (at) setOpen(at); });
  };
  return (
    <View>
      <View ref={(n) => { line.current = n as Measurable | null; }} collapsable={false} style={soft ? null : { alignSelf: "flex-start" }}>
        <Pressable testID="forecast-from" accessibilityRole="button" accessibilityLabel={`${W.from} ${name}`} aria-expanded={open !== null} onPress={press} {...hitProps({ w: 96, h: soft ? MIN_HIT : over ? 20 : 28 })}
                   style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s1, minHeight: soft ? MIN_HIT : over ? 20 : 28,
                            ...(soft ? { paddingHorizontal: SPACE.s3, borderWidth: 1, borderColor: ((globalThis as { __look?: string }).__look ?? "b") === "b" ? palette.line2 : palette.ink, borderRadius: palette.r.softIn } : null) }}>
          {!over && <Text style={{ ...TYPE.meta, color: palette.sub }}>{W.from}</Text>}
          <Text style={{ ...TYPE.metaBold, color: palette.ink, ...(soft ? { flex: 1 } : null) }}>{name}</Text>
          <Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={16} />
        </Pressable>
      </View>
      {open === true && (
        <View style={{ marginVertical: SPACE.s2, backgroundColor: palette.card, borderWidth: 1, borderColor: soft ? palette.line2 : palette.ink, ...(soft ? { borderRadius: palette.r.softIn, overflow: "hidden" } : palette.lift) }}>
          <List from={from} palette={palette} onPicked={shut} />
        </View>
      )}
      {open !== null && open !== true && <Over at={open} from={from} palette={palette} onClose={shut} />}
    </View>
  );
}

/** under an answer read from the app's own forecast: what it is, and to check the river */
export function OwnForecastNote({ from, palette }: { from: Choice | null | undefined; palette: Palette }) {
  return from?.use === OWN_MODEL ? <Text testID="own-forecast-note" style={{ ...TYPE.meta, color: palette.ink, marginTop: SPACE.s2 }}>{W.ownNote}</Text> : null;
}
