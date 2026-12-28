/**
 * (T377 item 1, owner idea T367 round 3 A2) THE FORECAST DAYS OF ONE WATERSHED GROUP, in a water's Conditions view — a compact
 * card: the group's name ("Chilliwack River watershed"), what the colours rank, then one row per day (Now, then each forecast day
 * the horizon chips offer), each in its band's colour for that day's standing (`palette.band`, T1401: five flat colours) with its
 * words; a day no gauge in the group reads wears the ungauged colour and a dash, said in the key. A tap on a day is the horizon
 * pick (`onPick`): the map and the view show that day. FOLDED by default (T872, owner 2026-11-18: "These section should be
 * collapsed in conditions I think unless someone expands"): the name and core's one line (`vm.summary`, the change points), a
 * chevron; a tap (or Enter / Space on the web) opens the day rows. The fold is shut again for another watershed group, whatever
 * the way in. (The VM is @app/ui `useBasinDays` → core `basinDaysVM`.)
 *
 * (T1189) The Conditions MAP's foot no longer draws this card's day strip: it draws the forecast row (`shell/ForecastRow`).
 */
import { BASIN_DAYS_WORDS, type BasinDayVM, type DayHorizon, type Horizon } from "@app/core";
import type { BasinDaysState } from "@app/ui";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { PartPending } from "./regs/NetWaiting";
import { SPACE, ungaugedColour, type Palette, type StandingBand } from "./theme";
import { TYPE } from "./type";
import { hitProps, MIN_HIT } from "./regs/hit";
import { Icon } from "./icons";

export function BasinDays({ state, palette, theme, onPick, onRetry, testID = "basin-days" }: {
  state: BasinDaysState;
  palette: Palette; theme: string;
  /** the horizon chips' pick (`col.pickDay`) */
  onPick?: (d: Horizon) => void;
  /** (T1689) ask again after a failed read */
  onRetry?: () => void;
  testID?: string;
}) {
  // (T872) the rows' fold: open for ONE group — another group (another water, another way in) opens shut
  const [openFor, setOpenFor] = useState<string | null>(null);
  const card = { gap: SPACE.s2, padding: SPACE.s3, borderWidth: 1, borderColor: palette.line2,
                 borderRadius: palette.r.box, backgroundColor: palette.card } as const;
  if (state.state === "loading" || state.state === "failed")
    // (T368) the one face for a part that is coming or cannot come: still loading, offline, or couldn't load
    return <PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state={state.state === "loading" ? "loading" : "failed"}
                        onRetry={onRetry} testID={`${testID}-${state.state}`} />;
  if (state.state === "none")
    return (
      <View testID={`${testID}-none`} style={card}>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{state.line}</Text>
      </View>
    );
  const { vm } = state;
  const open = openFor === state.basin.id;
  const none = ungaugedColour(theme);
  // (T1401, owner 2026-12-04 "A: 5 flat colours") a day wears its band's one colour (`palette.band`), the map's and the key's
  const fill = (s: BasinDayVM["standing"]) => (s === null || s === "no-record" ? none : palette.band[s as StandingBand]);
  const pick = (d: DayHorizon) => onPick?.(d);
  const buttons = vm.days.map((d) => (
    <Pressable key={d.day} testID={`${testID}-day-${d.day}`} accessibilityRole="button" accessibilityLabel={d.label}
               aria-pressed={d.on} onPress={() => pick(d.day)}
               // every day a full 44 px row of its own (no slop: the rows sit one under another)
               {...hitProps({ w: 200, h: MIN_HIT })}
               style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT,
                        paddingHorizontal: SPACE.s2, borderWidth: 1.5,
                        borderColor: d.on ? palette.ink : "transparent",
                        backgroundColor: d.on ? palette.tint : "transparent" }}>
      <Text style={{ ...TYPE.small, width: 56, color: d.on ? palette.ink : palette.sub }}>{d.chip}</Text>
      <View style={{ width: 22, height: 12, backgroundColor: fill(d.standing),
                     alignItems: "center", justifyContent: "center" }}>
        {/* (T1403) no forecast: a drawn dash, a mark and not a glyph, so no text size can clip it in the 12 px swatch */}
        {d.standing === null && <View testID={`${testID}-day-${d.day}-dash`} aria-hidden
                                      style={{ width: 10, height: 2, backgroundColor: palette.ink }} />}
      </View>
      <Text style={{ ...TYPE.small, flex: 1, color: d.standing === null ? palette.sub : palette.ink }}>{d.word}</Text>
    </Pressable>
  ));
  return (
    <View testID={testID} style={card}>
      {/* (T872) THE FOLD'S BUTTON: the name, then the summary (shut) or the scale (open); the chevron says which */}
      <Pressable testID={`${testID}-toggle`} accessibilityRole="button" accessibilityLabel={vm.toggle} aria-expanded={open}
                 onPress={() => setOpenFor(open ? null : state.basin.id)} {...hitProps({ w: 200, h: MIN_HIT })}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT }}>
        <View style={{ gap: 1, flex: 1 }}>
          <Text numberOfLines={1} style={{ ...TYPE.bodyStrong, fontSize: 13, lineHeight: 18, color: palette.ink }}>{vm.title}</Text>
          <Text testID={`${testID}-${open ? "scale" : "summary"}`}
                style={{ ...TYPE.caption, lineHeight: 15, color: open ? palette.sub : palette.ink }}>
            {open ? vm.scale : vm.summary}
          </Text>
        </View>
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </Pressable>
      {open && <View role="group" accessibilityLabel={vm.list} style={{ gap: 2 }}>{buttons}</View>}
      {vm.noneKey && open && <Text style={{ ...TYPE.caption, lineHeight: 15, color: palette.sub }}>{vm.noneKey}</Text>}
    </View>
  );
}
