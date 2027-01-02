/**
 * (T2197) THE FACTS PAGE: a white card a subject (jasij 2027-01-02, look P), its chart or its figures on it. A subject with more to tell is a button that opens its own page over
 * Facts. The page draws the list of `FactsTopic` in its order, so a new subject is one more entry (`WaterViews.tsx`, `topics`).
 */
import type { ReactNode } from "react";
import { Image, useWindowDimensions, View } from "react-native";
import { FACTS_CARD_WORDS as W, FACTS_YEAR_WORDS as Y, hatchToday, stockFishCode, stockMonths, yearOfHatches, yearOfRuns, type Hatches, type QuickCell, type RunsTable, type Stocking, type StockRow } from "@app/core";
import { isPrerendering, useBackLayer } from "@app/ui";
import { Chevron } from "../Chevron";
import { Icon, type IconName } from "../icons";
import { PageScroll } from "../PageScroll";
import { Pressable } from "../Pressable";
import { hitProps, MIN_HIT } from "../regs/hit";
import type { FishImages } from "../regs/types";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { usePageName } from "../useSay";
import { WaterInset } from "../WaterFrame";
import { Answer, FactsCard } from "./FactsCard";
import { MonthBars, YearList } from "./YearList";

export interface FactsTopic {
  readonly key: string; /** null: the card needs none */ readonly title: string | null; /** quiet, at the heading's end */ readonly aside?: string | null;
  /** read aloud after the title, where the card is a button */ readonly said?: string;
  readonly card: ReactNode;
  /** its page; null: all of it is on the card, which is then no button */ readonly body: ReactNode | null;
  /** the body brings its own cards */ readonly cards?: boolean;
  /** the card is a card already (the river's) */ readonly bare?: boolean;
}

export function FactsCards({ topics, palette, onOpen }: { topics: readonly FactsTopic[]; palette: Palette; onOpen: (key: string) => void }) {
  return (
    <View testID="facts-cards" style={{ gap: SPACE.s4 }}>
      {topics.map((t) => t.bare ? <View key={t.key}>{t.card}</View> : (
        <FactsCard key={t.key} testID={t.body === null ? `facts-flat-${t.key}` : `facts-open-${t.key}`} title={t.title} aside={t.aside} said={[t.title, t.said].filter(Boolean).join(". ")}
                   onPress={t.body === null ? null : () => onOpen(t.key)} palette={palette}>{t.card}</FactsCard>
      ))}
    </View>
  );
}

/** a subject's own page over Facts: back (the row at its top, Android's, the browser's) goes to Facts */
export function TopicPage({ topic: t, palette, onBack }: { topic: FactsTopic; palette: Palette; onBack: () => void }) {
  useBackLayer(true, onBack);
  const heading = usePageName(t.title ?? "");
  return (
    <View testID="facts-page" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: palette.tint }}>
      <PageScroll testID="facts-page-scroll" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
        <WaterInset style={{ paddingTop: SPACE.s1, paddingBottom: 32, gap: SPACE.s2 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Pressable testID="facts-page-back" accessibilityRole="button" accessibilityLabel={W.back} onPress={onBack}
                       style={{ width: MIN_HIT, height: MIN_HIT, marginLeft: -SPACE.s3, alignItems: "center", justifyContent: "center" }}>
              <Chevron kind="back" colour={palette.accent} />
            </Pressable>
            <Text ref={heading} accessibilityRole="header" style={{ ...TYPE.screen, color: palette.ink, flex: 1, minWidth: 0 }}>{t.title}</Text>
          </View>
          {t.cards ? t.body : <FactsCard palette={palette}>{t.body}</FactsCard>}
        </WaterInset>
      </PageScroll>
    </View>
  );
}

// ---- the plain figures ------------------------------------------------------------------------------------------------
const SIGN: Readonly<Record<string, IconName>> = { deep: "depth", big: "ruler", long: "ruler", year: "calendar", clear: "eye", launch: "sailboat", road: "car", camping: "tent", august: "thermometer", seaRun: "runs" };
/** what stands at a figure's sides in the window: the page's gutters and the card's */
const SIDES = 72;
/** the least a figure needs beside another */
const FIGURE = 140;

/** (jasij 2027-01-02, "two in a row") the figures, two in a row; one in a row in a narrow window or at large text */
export function WaterFigures({ cells, palette }: { cells: readonly QuickCell[]; palette: Palette }) {
  // the window's width, not a measured one: the words are in the first drawing, which is all that a page drawn ahead has
  const cols = Math.max(1, Math.min(2, Math.floor((useWindowDimensions().width - SIDES) / (FIGURE * useCappedScale()))));
  return (
    <View testID="info-tiles" style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {cells.map((c, i) => (
        <View key={c.key} testID={`info-tile-${c.key}`} accessible accessibilityLabel={c.said}
              style={{ width: `${100 / cols}%`, flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingVertical: SPACE.s3, paddingLeft: i % cols ? SPACE.s3 : 0,
                       borderTopWidth: i < cols ? 0 : 1, borderTopColor: palette.line, borderLeftWidth: i % cols ? 1 : 0, borderLeftColor: palette.line }}>
          <Icon name={SIGN[c.key] ?? "info"} size={24} colour={palette.sub} />
          <View style={{ flex: 1 }}>
            <Text style={{ ...TYPE.meta, color: palette.sub }}>{c.label}</Text>
            <Text style={{ ...TYPE.name, color: palette.ink }}>{c.answer}</Text>
            {c.small && <Text style={{ ...TYPE.meta, color: palette.sub }}>{c.small}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

/** a figure of a water before it is shortened (core `quickCell`); `link`: a way on from it */
export interface TileCell {
  readonly key: string; readonly question: string; readonly answer: string; readonly sub: string | null; readonly modelled: boolean; readonly small?: string | null; readonly label: string;
  readonly link?: { readonly words: string; readonly testID: string; readonly onPress: () => void } | null;
}
/** the same figures with all that is known of each, under "More about this lake" */
export function WholeFigures({ cells, palette }: { cells: readonly QuickCell<NonNullable<TileCell["link"]>>[]; palette: Palette }) {
  return (
    <View testID="facts-quick-rows">
      {cells.map((c, i) => (
        <View key={c.key} style={{ paddingVertical: SPACE.s2, borderTopWidth: i ? 1 : 0, borderTopColor: palette.line }}>
          <View testID={`facts-quick-${c.key}`} accessible accessibilityLabel={c.said} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s2, alignItems: "baseline", justifyContent: "space-between" }}>
            <Text style={{ ...TYPE.body, color: palette.ink }}>{c.label}</Text>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flexShrink: 1 }}>{c.whole}</Text>
          </View>
          {c.sub && <Text style={{ ...TYPE.small, color: palette.sub }}>{c.sub}</Text>}
          {c.link && (
            <Pressable testID={c.link.testID} accessibilityRole="button" accessibilityLabel={c.link.words} onPress={c.link.onPress} {...hitProps({ w: 120, h: MIN_HIT })} style={{ minHeight: MIN_HIT, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{c.link.words}</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

// ---- what stands on each card -----------------------------------------------------------------------------------------
const FISH = { width: 64, height: 28 } as const, STOCKED = { width: 112, height: 56 } as const, BARS = 48;
/** the insects a card shows; the rest are on its page */
const INSECTS = 5;

export function RunsFace({ table, fishImages, palette }: { table: RunsTable; fishImages?: FishImages; palette: Palette }) {
  const art = (code: string | null) => { const a = code ? fishImages?.[code]?.[0]?.thumb : null; return a ? <Image source={a} resizeMode="contain" accessibilityIgnoresInvertColors style={FISH} /> : null; };
  const rows = yearOfRuns(table), later = table.fish.flatMap((f) => f.lanes.map((l) => l.later)).find((w) => w !== null);
  return <>
    <YearList testID="facts-runs-year" rows={rows} pale={rows.some((r) => r.spans.some((s) => s.soft)) ? Y.someYears : null} now={table.day.x} month={table.day.month} art={art} palette={palette} />
    {/* (T1861) the dates are the sea's: how far that is, and that the fish get here later */}
    {later && <Text testID="facts-runs-later" style={{ ...TYPE.small, color: palette.sub }}>{later}</Text>}
  </>;
}

export function HatchFace({ hatches, today, palette }: { hatches: Hatches; today: Date; palette: Palette }) {
  const day = { month: today.getMonth() + 1, day: today.getDate() };
  return <YearList testID="facts-hatch-year" rows={yearOfHatches(hatches, isPrerendering() ? null : day, INSECTS)} now={hatchToday(day)} month={today.getMonth()} best={Y.best} pale={Y.some} palette={palette} />;
}

export function StockFace({ stocked, ago, rows, today, fishImages, palette }: { stocked: Stocking; ago: string; rows: readonly StockRow[]; today: Date; fishImages?: FishImages; palette: Palette }) {
  const months = stockMonths(rows, today), art = (fishImages?.[stockFishCode(rows[0]?.[1] ?? "")] ?? fishImages?.RB)?.[0]?.thumb;
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: SPACE.s3 }}>
        {art && <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={STOCKED} />}
        <Answer label={W.stocked} big={ago} sub={stocked.lastLines.map((l) => l.short).join("; ")} palette={palette} />
      </View>
      {stocked.note && <Text testID="facts-stocked-note" style={{ ...TYPE.meta, color: palette.sub }}>{stocked.note}</Text>}
      <View style={{ borderTopWidth: 1, borderTopColor: palette.line, paddingTop: SPACE.s3, gap: SPACE.s2 }}>
        {months.next && <Answer label={Y.next} big={months.next.month} sub={months.next.sub} palette={palette} />}
        <Text style={{ ...TYPE.meta, color: palette.sub }}>{Y.byMonth}</Text>
        <MonthBars of={months} month={today.getMonth()} height={BARS} palette={palette} />
      </View>
    </>
  );
}
