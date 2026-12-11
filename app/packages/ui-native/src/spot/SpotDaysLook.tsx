/**
 * (0.12.1 proposals, lane P4: AGENTS 34d; T1476) A SPOT'S NEXT DAYS, in the look the owner is shown (A-C; `today` is
 * `SpotPage`'s own forecast row). Predict mode only (some visit is rated); the one-visit mode stays as today. Words are
 * core's (`SPOT_DAY_WORDS`, `spotDayReading`, `factorRow`, `starRow`); it decides nothing. Removed with the looks the owner
 * does not pick.
 *
 *   A  scores in the tiles: each day's tile holds its score, the best day marked "Best"; the picked day's reading in one
 *      card: its head, one idea per line, then the factors as rows (label | value).
 *   B  a row per day: the day, its stars, its word, "Best"; the picked row opens its reading in place under it.
 *   C  bars by score: each day a bar as tall as its score, the score over it; the reading card as A.
 */
import { factorRow, LIKE_WORDS, RATING, SPOT_DAY_WORDS, spotDayReading, starRow, weekdayAbbr, type ProposalLook } from "@app/core";
import type { LikeDayVM, LikeVisitView } from "@app/ui";
import { View } from "react-native";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { hitProps, MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

const dayWords = (d: LikeDayVM) => (d.sub ? `${d.top}, ${d.sub}` : d.top);
const chip = (d: LikeDayVM) => (d.top === LIKE_WORDS.today ? d.top : weekdayAbbr(new Date(`${d.date}T12:00:00`).getDay()));
const value = (d: LikeDayVM) => (d.fraction == null ? null : d.fraction * RATING.max);

function Reading({ d, palette }: { d: LikeDayVM; palette: Palette }) {
  const sd = d.spotDay;
  if (!sd) return null;
  const r = spotDayReading({ day: dayWords(d), word: d.read, score: d.score, rests: sd.rests, closest: sd.closest, far: sd.far });
  return (
    <View testID="spot-day-reading" style={{ gap: SPACE.s1, padding: SPACE.s3, borderWidth: 1, borderColor: palette.line,
                                             backgroundColor: palette.card }}>
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.head}</Text>
      {r.lines.map((l) => <Text key={l} style={{ ...TYPE.small, color: palette.ink }}>{l}</Text>)}
      {sd.factors.length > 0 && (
        <View style={{ gap: SPACE.s1, marginTop: SPACE.s1, paddingTop: SPACE.s2, borderTopWidth: 1, borderTopColor: palette.line }}>
          <Text style={{ ...TYPE.caption, color: palette.sub }}>{SPOT_DAY_WORDS.diffHead}</Text>
          {sd.factors.map((f) => {
            const row = factorRow(f);
            return (
              <View key={f} accessible accessibilityLabel={f} style={{ flexDirection: "row", gap: SPACE.s3, minHeight: 24, alignItems: "center" }}>
                <Text style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>{row.label}</Text>
                <Text style={{ ...TYPE.small, color: palette.ink, flexShrink: 1, textAlign: "right" }}>{row.value}</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export function SpotDaysLook({ look, like, picked, onPick, palette }: {
  look: ProposalLook; like: LikeVisitView; picked: number | null; onPick: (i: number) => void; palette: Palette;
}) {
  const days = like.days ?? [];
  const at = picked ?? Math.max(0, days.findIndex((d) => d.best));
  const shown = days[at] ?? null;
  if (look === "B")
    return (
      <View testID="spot-days-look" style={{ gap: SPACE.s1 }}>
        <Text style={{ ...TYPE.caption, color: palette.sub }}>{SPOT_DAY_WORDS.tapWhy}</Text>
        {days.map((d, i) => {
          const on = i === at;
          const v = value(d);
          return (
            <View key={d.date} style={{ gap: SPACE.s1 }}>
              <Pressable testID={`spot-day-row-${i}`} accessibilityRole="button" aria-expanded={on} onPress={() => onPick(i)}
                         accessibilityLabel={SPOT_DAY_WORDS.rowLabel(dayWords(d), d.read, d.score, d.best)}
                         {...hitProps({ w: 300, h: MIN_HIT })}
                         style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT, paddingHorizontal: SPACE.s2,
                                  borderWidth: 1.5, borderColor: on ? palette.ink : palette.line, backgroundColor: on ? palette.tint : palette.card }}>
                <Text style={{ ...TYPE.bodyStrong, width: 56, color: palette.ink }}>{chip(d)}</Text>
                <Text style={{ ...TYPE.body, color: palette.accent }}>{v === null ? "-" : starRow(v, RATING.max)}</Text>
                <Text style={{ ...TYPE.small, flex: 1, color: palette.ink }}>{d.read ?? ""}</Text>
                {d.best && <Text style={{ ...TYPE.metaBold, color: palette.ink }}>{SPOT_DAY_WORDS.best}</Text>}
              </Pressable>
              {on && <Reading d={d} palette={palette} />}
            </View>
          );
        })}
      </View>
    );
  const bars = look === "C";
  const BAR_MAX = 44;
  return (
    <View testID="spot-days-look" style={{ gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.caption, color: palette.sub }}>{SPOT_DAY_WORDS.tapWhy}</Text>
      <View role="group" style={{ flexDirection: "row", gap: SPACE.s1, alignItems: "flex-end" }}>
        {days.map((d, i) => {
          const on = i === at;
          const v = value(d);
          return (
            <Pressable key={d.date} testID={`spot-day-tile-${i}`} accessibilityRole="button" aria-pressed={on} onPress={() => onPick(i)}
                       accessibilityLabel={SPOT_DAY_WORDS.rowLabel(dayWords(d), d.read, d.score, d.best)}
                       {...hitProps({ w: 40, h: MIN_HIT })}
                       style={{ flex: 1, alignItems: "stretch", gap: SPACE.s1, borderWidth: 2, borderColor: on ? palette.ink : "transparent" }}>
              <Text numberOfLines={1} style={{ ...TYPE.caption, textAlign: "center",
                                               color: on ? palette.ink : palette.sub }}>{chip(d)}</Text>
              {bars ? (
                <View style={{ height: BAR_MAX + 20, justifyContent: "flex-end", alignItems: "stretch", paddingHorizontal: SPACE.s1 }}>
                  <Text style={{ ...TYPE.small, color: palette.ink, textAlign: "center" }}>{v === null ? "-" : v.toFixed(1)}</Text>
                  <View style={{ height: v === null ? 2 : Math.max(4, (v / RATING.max) * BAR_MAX),
                                 backgroundColor: d.best ? palette.accent : palette.line2 }} />
                </View>
              ) : (
                <View style={{ minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1.5,
                               borderColor: d.best ? palette.accent : palette.line2, backgroundColor: d.best ? palette.tint : palette.card }}>
                  <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{d.score}</Text>
                </View>
              )}
              <Text numberOfLines={1} style={{ ...TYPE.caption, textAlign: "center", color: palette.ink }}>
                {d.best ? SPOT_DAY_WORDS.best : " "}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {shown && <Reading d={shown} palette={palette} />}
    </View>
  );
}
