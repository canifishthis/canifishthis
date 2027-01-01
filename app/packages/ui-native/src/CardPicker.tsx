/**
 * (T1304, T1401, T1938) THE WATER CARD'S PICKER, the top of its estimate tile: Flow | Level | Change as the tile's tabs, the same
 * options the Conditions map has (`CONDITIONS_PICKER`; the card has no Temp), over Now and the seven days in one row, every
 * day one tap. A card opened from the map on Change has its way back in the same place: a tap on Flow is Flow on Now
 * (`conditionsOptionPress`, core's one rule).
 */
import { CONDITIONS_PICKER, HORIZON_PICK, conditionsOptionOn, conditionsOptionPress } from "@app/core";
import type { ForecastFrom, Horizon, HorizonChipVM } from "@app/ui";
import { useRef } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import { useCoachTarget } from "./CoachMarks";
import { ForecastFromLine } from "./ForecastFrom";
import { PickCell, TabRow, labelScale, type PickOption } from "./PickRows";
import { Pressable } from "./Pressable";
import { MIN_HIT, hitProps } from "./regs/hit";
import { SPACE, type Palette } from "./theme";
import { TYPE, labelMinWidth } from "./type";
import { SwipeShield } from "./ViewSwipe";

export function CardPicker({ palette, chips, horizon, quantity, onPick, onQuantity, from = null }: {
  /** (T2169) the forecast the days are from, where the reader can pick one: under the days, which are its */
  from?: ForecastFrom | null;
  palette: Palette;
  /** the days; null (T1956): the refusal is not about a day, and only the tabs are drawn, the one way back from it */
  chips: readonly HorizonChipVM[] | null;
  /** the held horizon: a day, or `"change"` */
  horizon: Horizon;
  /** the quantity the card shows; absent: the card cannot switch it, and the tabs are not drawn */
  quantity?: "discharge" | "level"; onQuantity?: (q: "discharge" | "level") => void;
  onPick: (d: Horizon) => void;
}) {
  const at = { quantity: quantity ?? "discharge", horizon } as const;
  const show: readonly PickOption[] | null = quantity === undefined || onQuantity === undefined ? null
    : CONDITIONS_PICKER.options.filter((o) => o.key !== "temperature").map((o) => ({
      key: o.key, chip: o.chip, label: o.said, on: conditionsOptionOn(o.key, at),
      onPress: () => {
        const next = conditionsOptionPress(o.key, at);
        if (next.quantity !== at.quantity && (next.quantity === "level" || next.quantity === "discharge")) onQuantity(next.quantity);
        if (next.horizon !== at.horizon) onPick(next.horizon);
      } }));
  return (
    <View>
      {show && <TabRow palette={palette} testID="card-show" label={CONDITIONS_PICKER.label} options={show} />}
      {chips && <View style={{ paddingVertical: SPACE.s2, borderBottomWidth: 1, borderBottomColor: palette.line }}>
        <DayRow palette={palette} chips={chips} onPick={onPick} />
        {from && quantity !== "level" && <View style={{ paddingHorizontal: SPACE.s3, paddingTop: SPACE.s2 }}><ForecastFromLine from={from} palette={palette} /></View>}
      </View>}
    </View>
  );
}

/** a day's chip on two lines: "Sat 26" is "Sat" over "26"; "Now" is one */
const dayLines = (chip: string): readonly string[] => chip.split(" ");
const DAY_HEIGHT = 48;
/** on a wide card a day stops growing here, and the row stays at the left */
const DAY_MAX = 80;

/**
 * NOW AND THE SEVEN DAYS IN ONE ROW, always there: they share the width where each keeps its 44 px (a 390 px phone and wider), and
 * scroll sideways where they do not. Drawn again (the tile changes with the answer), the row opens where the chosen day is. A
 * sideways drag on it is the row's own scroll, never a change of tab (T1427).
 */
function DayRow({ palette, chips, onPick }: { palette: Palette; chips: readonly HorizonChipVM[]; onPick: (d: Horizon) => void }) {
  const ring = useCoachTarget("cond:horizons");
  const scroller = useRef<ScrollViewInstance>(null);
  const seen = useRef({ view: 0, content: 0, placed: false });
  const place = () => {
    const s = seen.current;
    if (s.placed || !s.view || !s.content) return;
    s.placed = true;
    const i = chips.findIndex((c) => c.on);
    if (i > 0 && s.content > s.view) scroller.current?.scrollTo({ x: Math.max(0, (i + 0.5) * (s.content / chips.length) - s.view / 2), animated: false });
  };
  const min = Math.max(MIN_HIT, ...chips.flatMap((c) => dayLines(c.chip)).map((t) => labelMinWidth(t, TYPE.regsBodyBold, labelScale(), SPACE.s2)));
  return (
    <View ref={ring} collapsable={false} testID="panel-horizons" style={{ alignSelf: "stretch" }}>
      <SwipeShield style={{ alignSelf: "stretch" }}>
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ flexGrow: 1 }}
                    onLayout={(e) => { seen.current.view = e.nativeEvent.layout.width; place(); }}
                    onContentSizeChange={(w) => { seen.current.content = w; place(); }}>
          <View testID="panel-horizons-list" accessibilityLabel={HORIZON_PICK.list} style={{ flexDirection: "row", flexGrow: 1 }}>
            {chips.map((c) => (
              <Pressable key={String(c.day)} testID={c.day === 0 ? "panel-horizons-0" : `panel-horizons-day-${c.day}`} onPress={() => onPick(c.day)}
                         {...hitProps({ w: min, h: DAY_HEIGHT })} accessibilityRole="button" accessibilityLabel={c.label} aria-pressed={c.on}
                         style={{ minWidth: min, maxWidth: Math.max(DAY_MAX, min), height: DAY_HEIGHT, flexGrow: 1, flexBasis: 0 }}>
                <PickCell palette={palette} lines={dayLines(c.chip)} on={c.on} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SwipeShield>
    </View>
  );
}
