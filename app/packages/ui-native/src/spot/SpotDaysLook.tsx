/**
 * (0.12.1 proposals, lane P4: AGENTS 34d; T1476) A SPOT'S NEXT DAYS. Round 1's pick (owner 2026-12-11): A, the scores in
 * tiles, the best day marked "Best". Round 2 (owner: "the description under your selection should be a lot better
 * formatted it should be a nice modern looking info pane"): the picked day's pane, in the look the owner is shown (`today`
 * is `SpotPage`'s own forecast row). Square corners, the hard shadow, words from core (`SPOT_DAY_WORDS`, `SPOT_PANE_WORDS`,
 * `factorRow`, `factorTrend`); it decides nothing. Removed with the looks the owner does not pick.
 *
 *   A  summary and rows: the day, its score large with its word, a weak guess said in a strip, "Based on" (the visits, the
 *      closest one and a bar of how similar), then each factor a row with its arrow.
 *   B  stat tiles: the day, then four small tiles (score, based on, closest visit, similar), then the factors as tiles.
 *   C  sections: a tinted head band (the day and its score), then "The guess", "Why" and "Compared with ..." under their
 *      own small heads, the factor rows ruled.
 */
import { factorRow, factorTrend, LIKE_WORDS, SPOT_DAY_WORDS, SPOT_PANE_WORDS, weekdayAbbr, type ProposalLook } from "@app/core";
import type { LikeDayVM, LikeVisitView } from "@app/ui";
import { View } from "react-native";
import { Badge } from "../Badge";
import { Divider } from "../Divider";
import { Icon, type IconName } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { hitProps, MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

const dayWords = (d: LikeDayVM) => (d.sub ? `${d.top}, ${d.sub}` : d.top);
const chip = (d: LikeDayVM) => (d.top === LIKE_WORDS.today ? d.top : weekdayAbbr(new Date(`${d.date}T12:00:00`).getDay()));
const ARROW: Record<ReturnType<typeof factorTrend>, IconName> = { up: "moveUp", down: "moveDown", same: "moveSame" };

function Kicker({ text, palette }: { text: string; palette: Palette }) {
  return <Text accessibilityRole="header" style={{ ...TYPE.section, color: palette.sub }}>{text}</Text>;
}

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

function Weak({ palette }: { palette: Palette }) {
  return (
    <View style={{ flexDirection: "row", gap: SPACE.s2, padding: SPACE.s2, backgroundColor: palette.tint, borderLeftWidth: 3,
                   borderLeftColor: palette.ink }}>
      <Text style={{ ...TYPE.small, flex: 1, color: palette.ink }}>{SPOT_PANE_WORDS.weak}</Text>
    </View>
  );
}

function FactorRow({ f, palette }: { f: string; palette: Palette }) {
  const r = factorRow(f);
  return (
    <View accessible accessibilityLabel={f} style={{ flexDirection: "row", gap: SPACE.s2, minHeight: 28, alignItems: "center" }}>
      <Icon name={ARROW[factorTrend(r.value)]} colour={palette.ink} size={16} />
      <Text style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>{r.label}</Text>
      <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flexShrink: 1, textAlign: "right" }}>{r.value}</Text>
    </View>
  );
}

function Tile({ label, value, palette, arrow }: { label: string; value: string; palette: Palette; arrow?: IconName }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`}
          style={{ flexBasis: "47%", flexGrow: 1, gap: SPACE.s1, padding: SPACE.s2, borderWidth: 1, borderColor: palette.line2 }}>
      <Text style={{ ...TYPE.caption, color: palette.sub }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
        {arrow && <Icon name={arrow} colour={palette.ink} size={16} />}
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flexShrink: 1 }}>{value}</Text>
      </View>
    </View>
  );
}

function Pane({ look, d, palette }: { look: ProposalLook; d: LikeDayVM; palette: Palette }) {
  const sd = d.spotDay;
  if (!sd) return null;
  const W = SPOT_PANE_WORDS;
  const c = sd.closest;
  const frame = { borderWidth: 1.5, borderColor: palette.ink, backgroundColor: palette.card, ...palette.lift } as const;
  const head = <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{dayWords(d)}</Text>;
  const score = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.figureBig, color: palette.ink }}>{d.score}</Text>
      {d.read && <Badge palette={palette} look="strong" label={d.read} />}
    </View>
  );
  const factors = sd.factors.map((f) => <FactorRow key={f} f={f} palette={palette} />);
  if (look === "B")
    return (
      <View testID="spot-day-pane" style={{ ...frame, gap: SPACE.s2, padding: SPACE.s3 }}>
        {head}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s2 }}>
          <Tile label={W.score} value={d.read ? `${d.score} ${d.read}` : d.score} palette={palette} />
          <Tile label={W.basedOn} value={W.visits(sd.rests)} palette={palette} />
          {c && <Tile label={W.closest} value={W.visit(c.stars, c.date)} palette={palette} />}
          {c && <Tile label={W.similarHead} value={`${c.pct}%`} palette={palette} />}
        </View>
        {sd.far && <Weak palette={palette} />}
        {c && sd.factors.length > 0 && <Kicker text={W.compared(c.stars, c.date)} palette={palette} />}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s2 }}>
          {sd.factors.map((f) => {
            const r = factorRow(f);
            return <Tile key={f} label={r.label} value={r.value} arrow={ARROW[factorTrend(r.value)]} palette={palette} />;
          })}
        </View>
      </View>
    );
  if (look === "C")
    return (
      <View testID="spot-day-pane" style={frame}>
        <View style={{ gap: SPACE.s1, padding: SPACE.s3, backgroundColor: palette.tint }}>
          {head}
          {score}
        </View>
        <View style={{ gap: SPACE.s2, padding: SPACE.s3 }}>
          <Kicker text={W.whyHead} palette={palette} />
          <Text style={{ ...TYPE.small, color: palette.ink }}>{W.visits(sd.rests)}</Text>
          {c && <Text style={{ ...TYPE.small, color: palette.ink }}>{`${W.closest}: ${W.visit(c.stars, c.date)}`}</Text>}
          {c && <Similar pct={c.pct} palette={palette} />}
          {sd.far && <Weak palette={palette} />}
          {c && sd.factors.length > 0 && (
            <View style={{ marginTop: SPACE.s1 }}>
              <Kicker text={W.compared(c.stars, c.date)} palette={palette} />
              {sd.factors.map((f, i) => (
                <View key={f}>{i > 0 && <Divider palette={palette} />}<FactorRow f={f} palette={palette} /></View>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  return (
    <View testID="spot-day-pane" style={{ ...frame, gap: SPACE.s3, padding: SPACE.s3 }}>
      <View style={{ gap: SPACE.s1 }}>{head}{score}</View>
      {sd.far && <Weak palette={palette} />}
      <Divider palette={palette} />
      <View style={{ gap: SPACE.s1 }}>
        <Kicker text={W.basedOn} palette={palette} />
        <Text style={{ ...TYPE.small, color: palette.ink }}>{W.visits(sd.rests)}</Text>
        {c && <Text style={{ ...TYPE.small, color: palette.ink }}>{`${W.closest}: ${W.visit(c.stars, c.date)}`}</Text>}
        {c && <Similar pct={c.pct} palette={palette} />}
      </View>
      {c && factors.length > 0 && (
        <>
          <Divider palette={palette} />
          <View style={{ gap: SPACE.s1 }}>
            <Kicker text={W.compared(c.stars, c.date)} palette={palette} />
            {factors}
          </View>
        </>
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
  return (
    <View testID="spot-days-look" style={{ gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.caption, color: palette.sub }}>{SPOT_DAY_WORDS.tapWhy}</Text>
      <View role="group" style={{ flexDirection: "row", gap: SPACE.s1, alignItems: "flex-end" }}>
        {days.map((d, i) => {
          const on = i === at;
          return (
            <Pressable key={d.date} testID={`spot-day-tile-${i}`} accessibilityRole="button" aria-pressed={on} onPress={() => onPick(i)}
                       accessibilityLabel={SPOT_DAY_WORDS.rowLabel(dayWords(d), d.read, d.score, d.best)}
                       {...hitProps({ w: 40, h: MIN_HIT })}
                       style={{ flex: 1, alignItems: "stretch", gap: SPACE.s1, borderWidth: 2, borderColor: on ? palette.ink : "transparent" }}>
              <Text numberOfLines={1} style={{ ...TYPE.caption, textAlign: "center", color: on ? palette.ink : palette.sub }}>{chip(d)}</Text>
              <View style={{ minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1.5,
                             borderColor: d.best ? palette.accent : palette.line2, backgroundColor: d.best ? palette.tint : palette.card }}>
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{d.score}</Text>
              </View>
              <Text numberOfLines={1} style={{ ...TYPE.caption, textAlign: "center", color: palette.ink }}>
                {d.best ? SPOT_DAY_WORDS.best : " "}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {shown && <Pane look={look} d={shown} palette={palette} />}
    </View>
  );
}
