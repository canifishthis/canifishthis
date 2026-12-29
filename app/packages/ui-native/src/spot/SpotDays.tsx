/**
 * (T1476; owner 2026-12-10: tiles "A", pane "A summary + rows ... compatible in future with fish predictions") A SPOT'S NEXT DAYS
 * when its days are predicted from rated visits: one score tile per day with the best day marked, and under them the picked
 * day's pane: its score large with its word, a weak guess said in a strip, "Based on" (the visits, the closest one and a bar of
 * how similar), then each factor a row with an arrow. Square corners, the hard shadow, words from core (`SPOT_DAY_WORDS`,
 * `SPOT_PANE_WORDS`, `factorRow`, `factorTrend`); it decides nothing. The factors are "label: value" lines (`LikeDayVM.spotDay`):
 * a later fish prediction gives its own the same way and this pane draws them unchanged.
 */
import { factorRow, factorTrend, LIKE_WORDS, SPOT_DAY_WORDS, SPOT_PANE_WORDS, weekdayAbbr } from "@app/core";
import type { LikeDayVM, LikeVisitView } from "@app/ui";
import { View } from "react-native";
import { Badge } from "../Badge";
import { Divider } from "../Divider";
import { Icon, type IconName } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { hitProps, MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";

const dayWords = (d: LikeDayVM) => (d.sub ? `${d.top}, ${d.sub}` : d.top);
const chip = (d: LikeDayVM) => (d.top === LIKE_WORDS.today ? d.top : weekdayAbbr(new Date(`${d.date}T12:00:00`).getDay()));
const ARROW: Record<ReturnType<typeof factorTrend>, IconName> = { up: "moveUp", down: "moveDown", same: "moveSame" };

function Kicker({ text, palette }: { text: string; palette: Palette }) {
  return <Text accessibilityRole="header" style={{ ...TYPE.section, color: palette.sub }}>{text}</Text>;
}

/** A bar of how alike (0-100) with its words under it: the bar's whole key. */
function Similar({ pct, palette }: { pct: number; palette: Palette }) {
  return (
    <View style={{ gap: SPACE.s1 }}>
      <View accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
            style={{ height: 6, backgroundColor: palette.line }}>
        <View style={{ width: `${pct}%`, height: 6, backgroundColor: palette.accent }} />
      </View>
      <Text style={{ ...TYPE.caption, color: palette.sub }}>{SPOT_PANE_WORDS.similar(pct)}</Text>
    </View>
  );
}

function FactorRow({ f, palette }: { f: string; palette: Palette }) {
  const r = factorRow(f);
  return (
    // (T1989) words that do not fit beside the name go under it, so the name is never squeezed
    <View accessible accessibilityLabel={f} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s2, minHeight: 28, alignItems: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, flexGrow: 1, maxWidth: "100%" }}>
        <Icon name={ARROW[factorTrend(r.value)]} colour={palette.ink} size={16} />
        <Text style={{ ...TYPE.small, color: palette.sub, flexShrink: 1 }}>{r.label}</Text>
      </View>
      <Text style={{ ...TYPE.bodyStrong, color: palette.ink, maxWidth: "100%", marginLeft: "auto", textAlign: "right" }}>{r.value}</Text>
    </View>
  );
}

function Pane({ d, palette }: { d: LikeDayVM; palette: Palette }) {
  const sd = d.spotDay;
  if (!sd) return null;
  const W = SPOT_PANE_WORDS;
  const c = sd.closest;
  return (
    <View testID="spot-day-pane" style={{ gap: SPACE.s3, padding: SPACE.s3, borderWidth: 1.5, borderColor: palette.ink,
                                          backgroundColor: palette.card, ...palette.lift }}>
      <View style={{ gap: SPACE.s1 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{dayWords(d)}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
          <Text style={{ ...TYPE.figureBig, color: palette.ink }}>{d.score}</Text>
          {d.read && <Badge palette={palette} look="strong" label={d.read} />}
        </View>
      </View>
      {/* (T1989) what the score does not know comes first, as it did before the visits were rated */}
      {sd.note && <Text testID="spot-day-note" style={{ ...TYPE.small, color: palette.ink }}>{sd.note}</Text>}
      {sd.far && (
        <View testID="spot-day-weak" style={{ padding: SPACE.s2, backgroundColor: palette.tint, borderLeftWidth: 3, borderLeftColor: palette.ink }}>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{W.weak}</Text>
        </View>
      )}
      {/* (T1925) a day with no score rests on no visit: "Based on 0 rated visits" read as if the visits below it were lost */}
      {sd.rests > 0 && (
        <>
          <Divider palette={palette} />
          <View testID="spot-day-based-on" style={{ gap: SPACE.s1 }}>
            <Kicker text={W.basedOn} palette={palette} />
            <Text style={{ ...TYPE.small, color: palette.ink }}>{W.visits(sd.rests)}</Text>
            {c && <Text style={{ ...TYPE.small, color: palette.ink }}>{`${W.closest}: ${W.visit(c.stars, c.date)}`}</Text>}
            {c && <Similar pct={c.pct} palette={palette} />}
          </View>
        </>
      )}
      {c && sd.factors.length > 0 && (
        <>
          <Divider palette={palette} />
          <View style={{ gap: SPACE.s1 }}>
            <Kicker text={W.compared(c.stars, c.date)} palette={palette} />
            {sd.factors.map((f) => <FactorRow key={f} f={f} palette={palette} />)}
          </View>
        </>
      )}
    </View>
  );
}

export function SpotDays({ like, picked, onPick, palette }: {
  like: LikeVisitView; picked: number | null; onPick: (i: number) => void; palette: Palette;
}) {
  const days = like.days ?? [];
  // (T2032) no best day: the first one with a score, so the page does not open on an empty day
  const best = days.findIndex((d) => d.best);
  // (T2035) and an open day before a closed one. (T2125) No open day has a score: today, never a later closed day that reads as today's answer
  const scored = days.findIndex((d) => d.read !== null && !d.closed);
  const at = picked ?? Math.max(0, best >= 0 ? best : scored >= 0 ? scored : 0);
  const shown = days[at] ?? null;
  return (
    <View testID="spot-days" style={{ gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.caption, color: palette.sub }}>{SPOT_DAY_WORDS.tapWhy}</Text>
      {/* (T1989) five tiles share one row, so their words stop growing at the size a control's label may have */}
      <View role="group" style={{ flexDirection: "row", gap: SPACE.s1, alignItems: "flex-end" }}>
        {days.map((d, i) => {
          const on = i === at;
          return (
            <Pressable key={d.date} testID={`spot-day-tile-${i}`} accessibilityRole="button" aria-pressed={on} onPress={() => onPick(i)}
                       accessibilityLabel={SPOT_DAY_WORDS.rowLabel(dayWords(d), d.read, d.score, d.best, d.barred)}
                       {...hitProps({ w: 40, h: MIN_HIT })}
                       style={{ flex: 1, alignItems: "stretch", gap: SPACE.s1, borderWidth: 2, borderColor: on ? palette.ink : "transparent" }}>
              <Text {...LABEL_PROPS} style={{ ...TYPE.caption, textAlign: "center", color: on ? palette.ink : palette.sub }}>{chip(d)}</Text>
              <View style={{ minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1.5,
                             borderColor: d.best ? palette.accent : palette.line2, backgroundColor: d.best ? palette.tint : palette.card }}>
                <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{d.score}</Text>
              </View>
              <Text {...LABEL_PROPS} style={{ ...TYPE.caption, textAlign: "center", color: palette.ink }}>
                {d.closed ? SPOT_DAY_WORDS.closed : d.best ? SPOT_DAY_WORDS.best : "\u00a0" /* a plain space has no height in a browser: the tiles stood at two heights */}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {shown && <Pane d={shown} palette={palette} />}
    </View>
  );
}
