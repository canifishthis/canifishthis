/**
 * (T2196, owner 2027-01-01 "Keep it, page 2: numbers first", "Models should be more under the hood") WHAT ONE GAUGE SAYS, as cards: its numbers
 * now with a bar from low to high and what is coming, its next days as a chart or a table, its past years. The river page and the gauge page show
 * the same cards. The words are core's `OUTLOOK_WORDS`, the facts `@app/ui` `useGaugeOutlook`; the plain chart with its models, its level and its
 * earlier years is `StationChart`, in a fold, and stands open by itself where there is no normal range to place the water in.
 */
import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { bandShort, bcWeekdayAbbr, bcMidnight, byWeekdays, CHANGE_LOW_WATER, forecastRunLine, localDate, now as clockNow, OWN_MODEL, figureIn, NET_WORDS, OUTLOOK_WORDS as W, CONDITIONS_WORDS, type ClarityStep, type Standing } from "@app/core";
import { type DamAbove, buildNextDays, buildPastYear, indexOfDay, riseWords, type GaugeOutlook, type Rise } from "@app/ui";
import { Badge } from "./Badge";
import { ForecastFromLine, ForecastFromName, OwnForecastNote } from "./ForecastFrom";
import { Icon } from "./icons";
import { PartPending } from "./regs/NetWaiting";
import { SoftCard, SoftSwitch, SOFT_PAD } from "./Soft";
import { Text } from "./Text";
import { ClarityDays, ClarityDrop, NextDaysChart, PastYearChart, type ClarityColours } from "./StandingCharts";
import { THREE_COLUMNS, useScaleUpTo, useStackedRows } from "./textScale";
import { LABEL_PROPS, LABEL_SCALE, TYPE } from "./type";
import { laid, round, SPACE, type Palette } from "./theme";

const CHART_H = 290, YEAR_H = 250;
type Quantity = "discharge" | "level";
const dayName = (day: string): string => bcWeekdayAbbr(bcMidnight(day) + 12 * 3_600_000);

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, set] = useState(0);
  return [w, (e) => { const n = Math.round(e.nativeEvent.layout.width); if (n > 0 && n !== w) set(n); }];
}

function Head({ palette, title, children }: { palette: Palette; title: string; children?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: SPACE.s3, rowGap: SPACE.s2, marginBottom: SPACE.s2 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{title}</Text>
      {children}
    </View>
  );
}

/** The strip that says what is coming: an arrow, how fast, how high and when. */
export function RisingStrip({ palette, rises }: { palette: Palette; rises: readonly Rise[] }) {
  if (!rises.length) return null;
  const up = rises[0]!.up;
  const ink = up ? palette.rise : palette.ink;   // a river that drops is news, not a warning
  return (
    <View testID="rising-strip" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: SOFT_PAD, paddingVertical: SPACE.s3, marginHorizontal: -SOFT_PAD,
                                         marginBottom: -SOFT_PAD, marginTop: SPACE.s4, backgroundColor: laid(ink, palette.card, 0.1) }}>
      <View style={{ width: 24, height: 24, borderRadius: round(24), alignItems: "center", justifyContent: "center", backgroundColor: ink }}>
        <Icon name={up ? "moveUp" : "moveDown"} colour={palette.card} size={16} />
      </View>
      <View style={{ flexShrink: 1 }}>{rises.map((r) => <Text key={r.day + String(r.dam)} style={{ ...TYPE.bodyStrong, color: ink }}>{riseWords(r)}</Text>)}</View>
    </View>
  );
}

/** what holds the water back above the gauge, in the approved line */
export function DamLine({ palette, dam }: { palette: Palette; dam: DamAbove }) {
  return <Text testID="now-dam" style={{ ...TYPE.body, color: palette.ink }}>{dam.kind === "dam" ? W.belowDam : W.belowWeir}</Text>;
}

/** the bar's five pieces, as wide as their share of past days but the outer two, which would be slivers */
const BAR = [["much-below", 0, 0.1, 14], ["below", 0.1, 0.25, 16], ["normal", 0.25, 0.75, 40], ["above", 0.75, 0.9, 16], ["much-above", 0.9, 1, 14]] as const;
/** where a percentile stands along the bar, in percent of its width */
export function barAt(p: number): number {
  let left = 0;
  for (const [, lo, hi, w] of BAR) { if (p <= hi) return left + ((Math.max(p, lo) - lo) / (hi - lo)) * w; left += w; }
  return 100;
}

/** FROM LOW TO HIGH: the five ranges side by side and where the water stands among them, at a point (a gauge) or over a stretch (an estimate). */
export function StandingBar({ palette, at, day, said }: { palette: Palette; at: number | readonly [number, number]; day: string; said: string }) {
  const [from, to] = typeof at === "number" ? [at, at] : at, left = barAt(from), wide = barAt(to) - left;
  const under = useStackedRows();   // large text: three words in one row are cut, so the middle one goes under
  const normal = <Text {...(under ? null : LABEL_PROPS)} testID="standing-bar-normal" style={{ ...TYPE.metaSemi, color: palette.ink, flexShrink: 1, textAlign: "center" }}>{W.normalFor(day)}</Text>;
  return (
    <View testID="standing-bar" role="img" aria-label={said} style={{ paddingTop: SPACE.s4 }}>
      {typeof at === "number" ? (
        <View testID="standing-arrow" style={{ position: "absolute", top: 1, left: `${left}%`, marginLeft: -SPACE.s2, width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 11,
                       borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: palette.ink }} />
      ) : (
        <View testID="standing-stretch" style={{ position: "absolute", top: 4, left: `${left}%`, width: `${wide}%`, height: 8, borderWidth: 2, borderBottomWidth: 0, borderColor: palette.ink }} />
      )}
      <View style={{ flexDirection: "row", gap: SPACE.s1 / 2 }}>
        {BAR.map(([k, , , w]) => (
          <View key={k} style={{ flexGrow: w, flexBasis: 0, height: 10, backgroundColor: palette.band[k] }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: SPACE.s2, marginTop: SPACE.s1 }}>
        <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{W.low}</Text>
        {!under && normal}
        <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.sub }}>{W.high}</Text>
      </View>
      {under && normal}
    </View>
  );
}

function Said({ palette, label, word, beta, drop, children }: { palette: Palette; label: string; word: string; beta?: boolean; drop?: ReactNode; children?: ReactNode }) {
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, gap: SPACE.s1 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s1, minHeight: 20 }}>
        <Text style={{ ...TYPE.meta, color: palette.sub }}>{label}</Text>
        {beta && <Badge palette={palette} label={W.beta} />}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
        {drop}
        <Text testID={drop ? "now-clarity" : "now-word"} style={{ ...TYPE.title, color: palette.ink, flexShrink: 1 }}>{word}</Text>
      </View>
      {children}
    </View>
  );
}

/**
 * THE WATER NOW, the one head of the river, the creek and the gauge page (jasij 2027-01-01: "in the header we should pick only one of the styles"):
 * the word, its numbers under it, the clarity beside it, the bar from low to high, and what is coming. An estimate has a stretch on the bar where a
 * gauge has an arrow, and no numbers.
 */
export function NowHead({ palette, standing, of = "discharge", at, day, said, flow = null, level = null, average = null, could = null, step, clarity, rises = [], dam = null, children }: {
  palette: Palette; standing: Standing;
  /** what the word is about: it names the head, and its number is first */
  of?: Quantity;
  /** where it stands among past years, 0 to 1; a pair: somewhere in between; null: no record */
  at: number | readonly [number, number] | null;
  day: string;
  /** the bar, aloud */
  said: string;
  flow?: number | null; level?: number | null;
  /** (T2213) a gauge the tide moves, on its level: the average of 25 hours, which the word is about and which stands beside it; the level now has a line under it */
  average?: number | null;
  /** an estimate: what else it could be */
  could?: string | null;
  step: ClarityStep | null; clarity?: ClarityColours;
  /** what is coming (`risesOf`) */
  rises?: readonly Rise[];
  /** what holds the water back above this gauge */
  dam?: DamAbove | null;
  /** what qualifies the word: when it was read, the tide, the ice. Never folded */
  children?: ReactNode;
}) {
  const unit = CONDITIONS_WORDS.unit;
  const numbers = [flow !== null ? `${figureIn(flow, "discharge")}\u00a0${unit.discharge}` : null, level !== null ? `${figureIn(average ?? level, "level")}\u00a0${unit.level}` : null].filter((t): t is string => !!t);
  if (of === "level") numbers.reverse();
  const word = bandShort(standing);
  return (
    <SoftCard palette={palette} testID="water-now">
      <View style={{ gap: SPACE.s3 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s4, rowGap: SPACE.s3 }}>
          <Said palette={palette} label={average !== null ? W.level : of === "level" ? W.levelNow : W.flowNow} word={word ?? numbers[0] ?? W.noStep}>
            {word && numbers.length > 0 && <Text testID="now-numbers" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{numbers.join(" · ")}</Text>}
            {!word && numbers[1] && <Text testID="now-numbers" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{numbers[1]}</Text>}
            {could && <Text testID="now-could" style={{ ...TYPE.body, color: palette.sub }}>{could}</Text>}
          </Said>
          {clarity && step !== null && <Said palette={palette} label={W.clarityNow} beta word={W.steps[step]} drop={<ClarityDrop palette={palette} clarity={clarity} step={step} size={28} />} />}
        </View>
        {average !== null && level !== null && <Text testID="now-level" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.levelNowIs(figureIn(level, "level"), unit.level)}</Text>}
        {at !== null && <StandingBar palette={palette} at={at} day={day} said={said} />}
        {dam && <DamLine palette={palette} dam={dam} />}
        {children}
      </View>
      <RisingStrip palette={palette} rises={rises} />
    </SoftCard>
  );
}

/** how many of the five bars stand filled for each word */
const LEVEL = { "much-below": 1, below: 2, normal: 3, above: 4, "much-above": 5 } as const;
/** FIVE RISING BARS, filled up to the word's own: how high the water is, without colour too. */
export function LevelBars({ palette, standing, size = 22 }: { palette: Palette; standing: keyof typeof LEVEL; size?: number }) {
  return (
    <View aria-hidden style={{ flexDirection: "row", alignItems: "flex-end", gap: SPACE.s1 / 2, height: size }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={{ width: Math.round(size / 5), height: Math.round(size * (0.2 + n * 0.16)), backgroundColor: n <= LEVEL[standing] ? palette.band[standing] : palette.line2 }} />
      ))}
    </View>
  );
}

function DaysTable({ palette, o, quantity, clarity }: { palette: Palette; o: GaugeOutlook; quantity: Quantity; clarity?: ClarityColours }) {
  const unit = CONDITIONS_WORDS.unit[quantity];
  const scale = useScaleUpTo(LABEL_SCALE);   // the day's name grows with the text, and so does its column
  const under = useStackedRows(THREE_COLUMNS);   // large text: the clarity goes under the flow, so no word is broken
  return (
    <View testID="next-days-table">
      {o.outlook.rows.map((r, k) => {
        const word = W.span(r.leastStanding, r.standing), value = `${W.range(figureIn(r.least, quantity), figureIn(r.value, quantity))} ${unit}`, name = !k ? W.now : r.day === localDate(clockNow()) ? W.todayRow : dayName(r.day);
        const clear = clarity && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1, width: 92 }}>
            <ClarityDrop palette={palette} clarity={clarity} step={r.step} size={20} />
            <Text {...LABEL_PROPS} style={{ ...TYPE.meta, color: palette.ink }}>{r.step === null ? "" : W.steps[r.step]}</Text>
          </View>
        );
        return (
          <View key={`${k ? 1 : 0}${r.day}`} accessible accessibilityLabel={W.dayAloud(name, word, value, clarity && r.step !== null ? W.steps[r.step] : null)}
                style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 56, paddingVertical: under ? SPACE.s2 : 0, borderTopWidth: k ? 1 : 0, borderTopColor: palette.line }}>
            <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink, width: 48 * scale }}>{name}</Text>
            {r.standing !== "no-record" && <LevelBars palette={palette} standing={r.standing} />}
            <View style={{ flex: 1 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{word}</Text>
              <Text style={{ ...TYPE.meta, color: palette.sub }}>{value}</Text>
              {under && clear}
            </View>
            {!under && clear}
          </View>
        );
      })}
    </View>
  );
}

/** (T2207) How far the days ahead may be trusted (core `forecastDoubt`), over them on every page that shows some. */
export function DoubtLine({ palette, doubt }: { palette: Palette; doubt: string }) {
  return <Text testID="forecast-doubt" style={{ ...TYPE.body, color: palette.ink }}>{doubt}</Text>;
}

/** THE NEXT DAYS, as a chart or as a table. Null where there is no normal range or no reading to place. */
export function NextDaysCard({ palette, o, quantity, clarity: offered, rises = [], dam = null, doubt = null }: { palette: Palette; o: GaugeOutlook; quantity: Quantity; rises?: readonly Rise[]; clarity?: ClarityColours; dam?: DamAbove | null; /** `useDoubt`: said while a forecast of flow is drawn; below a dam the range says it */ doubt?: string | null }) {
  const [width, measure] = useWidth();
  const [look, setLook] = useState<"chart" | "table">("chart");
  const scale = useScaleUpTo(LABEL_SCALE);
  const clarity = o.run ? offered : undefined;   // with no days ahead, only the past: no clarity is estimated for it
  const first = o.outlook.rows[0];
  if (!o.days || !first) return null;
  const vm = width ? buildNextDays({ ...o.days, clarityOn: clarity ? o.days.clarityOn : undefined, width, height: CHART_H + 54 * (scale - 1), head: 30 * scale, foot: 24 * scale, nowLabel: W.now }) : null;
  const normal = o.band[indexOfDay(first.day)] ?? null, made = Date.parse(o.run?.issuedAt ?? ""), stale = Number.isFinite(made) && byWeekdays(made, clockNow()) === "stale";
  const said = W.nextDaysAloud(`${figureIn(first.value, quantity)} ${CONDITIONS_WORDS.unit[quantity]}, ${(bandShort(first.standing) ?? "").toLowerCase()}`,
                               rises.length ? rises.map((r) => riseWords(r)).join(". ") : null);
  return (
    <SoftCard palette={palette} testID="next-days">
      <Head palette={palette} title={o.run ? W.nextDays : W.lastDays}>
        {o.run && <SoftSwitch palette={palette} testID="next-days-look" label={W.show} options={(["chart", "table"] as const).map((k) => ({ key: k, label: W[k], on: look === k, onPress: () => setLook(k) }))} />}
      </Head>
      {(o.from || o.missing || o.run?.model === OWN_MODEL || o.run?.model === "ELF" || stale) && (
        <View style={{ marginBottom: SPACE.s3 }}>
          {o.from && <ForecastFromLine from={o.from} palette={palette} soft />}
          {o.missing && <Text testID="forecast-missing" style={{ ...TYPE.meta, color: palette.sub, marginTop: o.from ? SPACE.s2 : 0 }}>{W.notHere(o.missing)}</Text>}
          {!o.from && !o.missing && o.run?.model === OWN_MODEL && <ForecastFromName model={o.run.model} palette={palette} />}
          <OwnForecastNote model={o.run?.model} palette={palette} />
          {o.run?.model === "ELF" && <Text testID="elf-low-water" style={{ ...TYPE.meta, color: palette.sub, marginTop: SPACE.s2 }}>{CHANGE_LOW_WATER}</Text>}
          {stale && <Text testID="forecast-old" style={{ ...TYPE.meta, color: palette.sub, marginTop: SPACE.s2 }}>{forecastRunLine({ model: o.run!.model, issuedAt: o.run!.issuedAt!, horizonDays: o.run!.horizonDays })}</Text>}
        </View>
      )}
      {doubt && o.run && !o.byDam && <View style={{ marginBottom: SPACE.s3 }}><DoubtLine palette={palette} doubt={doubt} /></View>}
      <View onLayout={measure} style={look === "chart" ? { marginHorizontal: -SOFT_PAD, marginBottom: -SPACE.s2 } : null}>
        {look === "table" ? <DaysTable palette={palette} o={o} quantity={quantity} clarity={clarity} /> : vm && (
          <>
            <NextDaysChart vm={vm} palette={palette} quantity={quantity} unit={CONDITIONS_WORDS.unit[quantity]} said={said} clarity={clarity}
                           normal={normal ? W.range(figureIn(normal[1], quantity), figureIn(normal[3], quantity)) : null} />
            {clarity && vm.fill.length > 0 && <ClarityDays vm={vm} palette={palette} clarity={clarity} />}
          </>
        )}
      </View>
      {!o.run && (!o.partial || dam?.warns === "no") && <Text testID="next-days-none" style={{ ...TYPE.meta, color: palette.sub, marginTop: SPACE.s2 }}>{dam?.warns === "no" ? W.damControls : W.noForecast}</Text>}
    </SoftCard>
  );
}

/** how many years are offered, the newest last */
const YEARS = 3;
export function PastYearCard({ palette, o, quantity }: { palette: Palette; o: GaugeOutlook; quantity: Quantity }) {
  const [width, measure] = useWidth();
  const [picked, setPicked] = useState<number | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const shown = o.years.slice(Math.max(0, Math.min(o.opens - YEARS + 1, o.years.length - YEARS)), o.opens + 1);
  const y = shown.find((v) => v.year === picked) ?? shown[shown.length - 1];
  const unit = CONDITIONS_WORDS.unit[quantity];
  const vm = y ? buildPastYear({ year: y.year, values: y.values, band: o.band, width: width || 320, height: YEAR_H, at }) : null;
  if (o.partial) return <PartPending palette={palette} what={NET_WORDS.part.pastYears} state="failed" onRetry={o.again} testID="past-year-pending" />;
  if (!y || !vm) return null;
  const r = vm.read, word = bandShort(r.standing);
  return (
    <SoftCard palette={palette} testID="past-year">
      <Head palette={palette} title={W.pastYear}>
        {shown.length > 1 && (
          <SoftSwitch palette={palette} testID="past-year-pick" label={W.year}
                      options={shown.map((v) => ({ key: String(v.year), label: String(v.year), on: v.year === y.year, onPress: () => setPicked(v.year) }))} />
        )}
      </Head>
      <View testID="past-year-read" style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s5, rowGap: SPACE.s2, marginBottom: SPACE.s3 }}>
        <View style={{ flexGrow: 1 }}>
          <Text style={{ ...TYPE.meta, color: palette.sub }}>{W.date(r.day)}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
            {r.standing !== "no-record" && <LevelBars palette={palette} standing={r.standing} size={20} />}
            <Text style={{ ...TYPE.name, color: palette.ink }}>{word ?? W.noStep}</Text>
          </View>
          <Text style={{ ...TYPE.meta, color: palette.ink }}>{`${figureIn(r.value, quantity)} ${unit}`}</Text>
        </View>
        {r.normal && (
          <View style={{ flexGrow: 1 }}>
            <Text style={{ ...TYPE.meta, color: palette.sub }}>{W.normalThatWeek}</Text>
            <Text style={{ ...TYPE.name, color: palette.ink }}>{W.to(figureIn(r.normal[0], quantity), figureIn(r.normal[1], quantity))}</Text>
            <Text style={{ ...TYPE.meta, color: palette.ink }}>{unit}</Text>
          </View>
        )}
      </View>
      <View onLayout={measure}>{width > 0 && <PastYearChart vm={vm} palette={palette} quantity={quantity} unit={unit} onRead={setAt} />}</View>
    </SoftCard>
  );
}

/** The next days and the past year while they are read, or could not be: said, with Try again, never a page that is only shorter. */
export function OutlookPending({ palette, o }: { palette: Palette; o: GaugeOutlook }) {
  return o.state === "ready" ? null : <PartPending palette={palette} what={NET_WORDS.part.pastYears} state={o.state} onRetry={o.again} testID="outlook-pending" />;
}
