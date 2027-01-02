/**
 * (T2172, owner 2027-01-01) THE INSECT HATCHES behind their card on the Facts page (`FactsPage.tsx` `TopicPage`): the year as bars (a month is a button), the insect groups (a
 * press shows one alone) and the insects of the month, each with its own year as a band; a press opens what is known of it. Core's `hatches.ts` gives every word, count and date.
 */
import { useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { HATCH_WORDS, hatchAt, hatchBars, hatchLines, hatchList, hatchMonths, hatchToday, type Hatch, type HatchDay, type Hatches, type HatchGroup, type HatchLevel } from "@app/core";
import { Chevron } from "../Chevron";
import { Divider } from "../Divider";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { BugArt, hatchColour } from "./BugArt";
import { HatchBars } from "./HatchBars";

/** An insect's year: thin from the first to the last, thick at its best, with a line on today. */
function Band({ hatch, day, palette }: { hatch: Hatch; day: HatchDay; palette: Palette }) {
  const h = 12, lo = h / 3, hi = (h * 2) / 3, fill = hatchColour(hatch.group, palette);
  return (
    <View aria-hidden style={{ height: h, backgroundColor: palette.wash }}>
      <Svg width="100%" height={h} viewBox={`0 0 1000 ${h}`} preserveAspectRatio="none">
        {hatch.spans.map((s) => {
          const [a, b, c, d] = s.map((n) => hatchAt(n) * 1000) as [number, number, number, number];
          return <Path key={a} fill={fill} d={c > b ? `M${a} ${lo} L${b} 1 L${c} 1 L${d} ${lo} L${d} ${hi} L${c} ${h - 1} L${b} ${h - 1} L${a} ${hi} Z` : `M${a} ${lo} H${d} V${hi} H${a} Z`} />;
        })}
      </Svg>
      <View style={{ position: "absolute", top: -1, bottom: -1, left: `${hatchToday(day) * 100}%`, width: 2, backgroundColor: palette.ink }} />
    </View>
  );
}

function InsectRow({ hatches, hatch, level, day, palette }: { hatches: Hatches; hatch: Hatch; level: HatchLevel; day: HatchDay; palette: Palette }) {
  const [open, setOpen] = useState(false), when = hatchMonths(hatch);
  return (
    <View>
      <Divider palette={palette} />
      <Pressable testID={`hatch-row-${hatch.id}`} accessibilityRole="button" accessibilityLabel={[hatch.name, HATCH_WORDS.level[level], when].filter(Boolean).join(", ")} aria-expanded={open}
                 onPress={() => setOpen(!open)} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, paddingVertical: SPACE.s2, minHeight: MIN_HIT }}>
        <BugArt kind={hatch.kind} colour={hatchColour(hatch.group, palette)} size={40} />
        <View style={{ flex: 1, gap: SPACE.s1 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: SPACE.s2 }}>
            <Text style={{ ...TYPE.bodyStrong, color: level ? palette.ink : palette.sub, flexGrow: 1 }}>{hatch.name}</Text>
            {level > 0 && <Text style={{ ...TYPE.small, color: palette.ink, fontWeight: level === 2 ? "700" : "400" }}>{HATCH_WORDS.level[level]}</Text>}
            <Text testID={`hatch-when-${hatch.id}`} style={{ ...TYPE.bodyStrong, color: level ? palette.ink : palette.sub, marginLeft: "auto" }}>{when}</Text>
          </View>
          <Band hatch={hatch} day={day} palette={palette} />
        </View>
        <Chevron kind="fold" open={open} colour={palette.sub} size={16} />
      </Pressable>
      {open && (
        <View testID={`hatch-about-${hatch.id}`} style={{ paddingBottom: SPACE.s2, gap: SPACE.s1 }}>
          {hatchLines(hatches, hatch, day).map((l) => (
            <View key={l.label} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s2 }}>
              <Text style={{ ...TYPE.small, color: palette.sub, minWidth: 76 }}>{l.label}</Text>
              <Text style={{ ...TYPE.small, color: palette.ink, flexShrink: 1 }}>{l.value}</Text>
            </View>
          ))}
          <Text style={{ ...TYPE.small, color: palette.sub }}>{hatch.source}</Text>
        </View>
      )}
    </View>
  );
}

export function HatchBody({ hatches, day, palette }: { hatches: Hatches; day: HatchDay; palette: Palette }) {
  const [month, setMonth] = useState(day.month), [only, setOnly] = useState<HatchGroup | null>(null);
  const rows = only ? hatches.rows.filter((r) => r.group === only) : hatches.rows, list = hatchList(rows, month, day);
  return (
    <View style={{ gap: SPACE.s3 }}>
      <HatchBars bars={hatchBars(rows)} month={month} height={96} onPick={setMonth} palette={palette} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s2 }}>
        {hatches.groups.map((g) => {
          const on = only === g;
          return (
            <Pressable key={g} testID={`hatch-group-${g}`} accessibilityRole="button" accessibilityLabel={HATCH_WORDS.groups[g]} aria-pressed={on} onPress={() => setOnly(on ? null : g)}
                       style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1, minHeight: MIN_HIT, paddingHorizontal: SPACE.s2,
                                borderWidth: on ? 2 : 1, borderColor: on ? palette.accent : palette.line2, borderRadius: palette.r.chip }}>
              <View style={{ width: 12, height: 12, backgroundColor: hatchColour(g, palette) }} />
              <Text style={{ ...TYPE.small, color: palette.ink, fontWeight: on ? "700" : "400" }}>{HATCH_WORDS.groups[g]}</Text>
            </Pressable>
          );
        })}
      </View>
      <View>
        <Text testID="hatch-heading" accessibilityRole="header" style={{ ...TYPE.sectionHead, color: palette.ink, paddingBottom: SPACE.s1 }}>{list.heading}</Text>
        {list.rows.map((r) => <InsectRow key={r.hatch.id} hatches={hatches} hatch={r.hatch} level={r.level} day={day} palette={palette} />)}
        <Divider palette={palette} />
      </View>
      <Text testID="hatch-note" style={{ ...TYPE.small, color: palette.sub }}>{`${HATCH_WORDS.key} ${hatches.note}`}</Text>
    </View>
  );
}
