/**
 * The Keep tab's small blocks (T25/T27 shapes, drawn for T21): the closed / tidal banner, the inherited line, a caveat
 * block, "Where you can’t fish", the Possession row, the Other fish list, the outside-B.C. foot. tokens.md §5. No logic:
 * each draws its VM slice.
 */
import { Fragment, useContext, useState, type ReactNode } from "react";
import { Image, PixelRatio, useWindowDimensions, View } from "react-native";
import { LayoutWidthContext } from "@app/ui";
import { nameAndValueFit, NameValue, useNarrowWindow } from "../NameValue";
import { MIN_HIT } from "./hit";
import { Text } from "../Text";
import Svg, { Circle, Path } from "react-native-svg";
import { GLANCE_WORDS, OPEN, SALMON_ISSUE_WORDS, WORDS, authorityWeb, sourceLineOf, daylightOffsets, lineSourcesOf, timedLineText, type BannerVM, type DaylightAt, type GlanceRowVM, type CaveatVM, type InheritedVM, type OtherFishKeyVM, type OtherFishRowVM, type PossessionVM, type WhereNotVM } from "@app/core";
import { Icon } from "../icons";
import { Chevron } from "../Chevron";
import { Badge, BadgeRow } from "../Badge";
import { LABEL_SCALE, TYPE } from "../type";
import { useCappedScale } from "../textScale";
import { GUTTER, SPACE, type Palette } from "../theme";
import { LineText, TermText, type KeepActions } from "./LineText";
import { RegsPress } from "./RegsPress";
import type { FishImages } from "./types";
import { useCoachTarget } from "../CoachMarks";
import { SourceRow } from "../SourceRow";
import { keepTone, releaseKeyTone, warnTone } from "@app/core";
import { toneColour } from "../tone";

/** (T40) a full-width press row at least 44 tall (`minHeight: 44`): its known box */
const ROW = { w: 44, h: 44 } as const;
/** (T907, owner 2026-11-19 ~06:50: "the trable is weird spacing with the same words liek release") every row of the
 *  species table ends in ONE slot this wide — the Other fish rows' ›, the trout and salmon folds' ⌄ / ⌃, or nothing on a
 *  plain row — so each row's value ends on the same right edge, whatever its mark */
const END_W = 18;
/** the row's end slot: its mark centred in `END_W` */
const End = ({ children }: { children?: ReactNode }) =>
  <View testID="row-end" style={{ width: END_W, alignItems: "center", justifyContent: "center" }}>{children}</View>;

export function ClosedBanner({ banner, palette, actions }: { banner: BannerVM; palette: Palette; actions: KeepActions }) {
  const tone = palette.closed;   // the prototype draws the tidal banner in the closed rule too (.banner)
  // (owner 2026-11-04: "the all closed sections list is collapsed") the stretches closed all year fold under their count
  const [open, setOpen] = useState(false);
  return (
    <View testID="keep-banner" style={{ marginTop: 8, marginHorizontal: GUTTER, paddingTop: 10, paddingBottom: 4, borderTopWidth: 1.5, borderTopColor: tone }}>
      {banner.big.map((b, i) => <Text key={i} testID="st:closed" style={[TYPE.lead, { color: tone }]}>{b}</Text>)}
      {banner.paras.map((p, i) => <Text key={i} style={[TYPE.regsBody, { color: palette.ink, marginVertical: 4 }]}>{p}</Text>)}
      {banner.dfo && (
        <>
          {banner.dfo.checked && <Text testID="closed-dfo-checked" style={[TYPE.meta, { color: palette.sub, marginTop: SPACE.s1 }]}>{banner.dfo.checked}</Text>}
          <SourceRow vm={sourceLineOf({ web: [authorityWeb("dfo")] })} palette={palette} testID="closed-source" />
        </>
      )}
      {banner.chain.map((c, i) => (
        <View key={i} style={{ minHeight: 44, paddingTop: 8, borderTopWidth: 1, borderTopColor: palette.line }}>
          <Text style={[TYPE.regsBody, { color: palette.ink }]}>{c.text} <Text style={[TYPE.meta, { color: palette.sub }]}>{c.scope}</Text></Text>
          {/* (T1031 item 3) the closure's pages (or its local authority's page, T981) then "Who says so ›" (its rule's sheet),
              as the one Source line, where a boxed "SOURCE" chip opened the rule beside the bare links */}
          <SourceRow vm={lineSourcesOf(c.book, c.about ?? c.text, OPEN.rule(c.rule))} palette={palette} onBook={actions.onBook} onSheet={actions.onSheet}
                     testID="closed-source" sheetTestID="chip:source" />
        </View>
      ))}
      {banner.merged && (
        <View style={{ marginTop: 8 }}>
          <RegsPress copies testID="merged-fold" accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} box={ROW} style={{ minHeight: 44, justifyContent: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={16} />
              <Text style={[TYPE.regsBody, { color: palette.ink, flex: 1 }]}>{banner.merged.label}</Text>
            </View>
          </RegsPress>
          {open && banner.merged.items.map((x, i) => (
            <View key={i} style={{ paddingVertical: 4, paddingLeft: 16 }}>
              <Text style={[TYPE.regsBody, { color: palette.ink }]}>{x.text}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 }}>
                {x.level && <BadgeRow><Badge palette={palette} label={x.level} textTestID="chip:level" /></BadgeRow>}
                <LineText line={x.book} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} />
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function InheritedLine({ inherited, palette, actions }: { inherited: InheritedVM; palette: Palette; actions: KeepActions }) {
  return (
    <View testID="keep-inherited" style={{ marginTop: 8, marginHorizontal: GUTTER, paddingTop: 6, paddingBottom: 6, paddingLeft: 10, borderLeftWidth: 3, borderLeftColor: palette.accent }}>
      <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: palette.accent, opacity: 0.06 }} />
      <Text testID="kicker:inherited" style={[TYPE.kicker, { color: palette.accent }]}>{inherited.label}</Text>
      {inherited.lines.map((l, i) => (
        <View key={i}>
          <LineText line={l.says} style={TYPE.regsBody} color={palette.ink} palette={palette} actions={actions} />
          {l.caution && <Text style={[TYPE.meta, { color: palette.sub, marginTop: 2 }]}>{l.caution}</Text>}
        </View>
      ))}
    </View>
  );
}

/**
 * A caveat block. The in-part block is page v36's fold (details.inpart). The others are the prototype's `.caveats`
 * (CSS 113–117, 711–712, 827; T27 notes): a 3 px `restricted` rule on the left (it marks "restricted here at some times,
 * sides or anglers" — T39's palette gate lists it), the label in `metaBold` `sub` (`.caveats .lbl`: 700 --t4, no caps, no
 * tracking; `testID="kicker:<kind>"`), and each item a button (`.factbtn`) opening its rule's sheet, with the Rule book
 * link after it (prototype citeBooks — never inside the button).
 */
export function CaveatBlock({ caveat, palette, actions, inset = true }: { caveat: CaveatVM; palette: Palette; actions: KeepActions;
  /** (T372) false inside a card that keeps its own gutter (the salmon card) */
  inset?: boolean }) {
  const gutter = inset ? GUTTER : 0;
  // page v36 details.inpart: folded, hot or not — except (T208) when a rule of a named area is in force on the day
  // (T620 G20) the fold is DERIVED from the day (open while an area rule is in force) unless the reader toggled it, so the
  // same day shows the same fold however it was reached (a step from inside the area's dates, or the day opened directly)
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? !!caveat.areaNow;
  const setOpen = (v: boolean) => setChoice(v);
  const item = (x: CaveatVM["items"][number], i: number) => {
    const words = (
      <>
        {x.area && <Text testID="caveat-area-tag" style={[TYPE.metaBold, { color: palette.restricted }]}>{x.area.tag}:</Text>}
        <LineText line={x.what} style={TYPE.regsBodySemi} color={palette.ink} palette={palette} actions={actions} />
        {x.where && <Text style={[TYPE.meta, { color: palette.sub }]}>{x.where}</Text>}
      </>
    );
    return (
      <View key={i} testID={x.area ? "keep-caveat-area" : "keep-caveat-item"}
            style={[{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: palette.line },
                    // (T208) a rule of one area of the water is set apart from the whole-water rules: a bar on the left
                    x.area && { paddingLeft: 10, borderLeftWidth: 3, borderLeftColor: palette.restricted }]}>
        {x.rule ? (
          <RegsPress copies accessibilityRole="button" onPress={() => actions.onSheet(OPEN.rule(x.rule!))} box={ROW} style={{ minHeight: 44, justifyContent: "center" }}>
            {words}
          </RegsPress>
        ) : words}
        {x.area?.map && <LineText line={x.area.map} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} />}
        {x.book.length > 0 && <LineText line={x.book} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} />}
        {/* (T372) a salmon place's DFO words, a line each */}
        {x.detail?.map((d) => <Text key={d} selectable testID="caveat-detail" style={[TYPE.meta, { color: palette.sub }]}>{d}</Text>)}
      </View>
    );
  };
  const head = (caveat.kind === "inpart" ? WORDS.INPART_IC : "") + caveat.title;
  // (T796) a section's note: Python's sentence, said as it is — body text under a quiet rule, no label, nothing to open
  // (T1802) the book's warning about the ground: the page's warning bar and band, in the body's size
  if (caveat.kind === "note") return (
    <View testID="keep-caveat" style={[{ marginTop: 8, marginHorizontal: gutter, paddingTop: 6, paddingBottom: 6, paddingLeft: 10,
                                         borderLeftWidth: 3, borderLeftColor: palette.line2 },
                                       caveat.hot && { borderLeftWidth: 4, borderLeftColor: palette.warning, backgroundColor: palette.noAccessBand, paddingRight: 12 }]}>
      <Text selectable testID="kicker:note" style={[caveat.hot ? TYPE.regsBody : TYPE.meta, { color: palette.ink }]}>{caveat.title}</Text>
    </View>
  );
  if (caveat.kind === "soon") return <StartsSoon soon={caveat} palette={palette} actions={actions} />;
  const body = (
    <>
      {caveat.calm && <Text style={[TYPE.meta, { color: palette.sub, marginBottom: 4 }]}>{caveat.calm}</Text>}
      {caveat.items.map(item)}
      {caveat.later && caveat.later.length > 0 && (
        <>
          <Text testID="kicker:later" style={[TYPE.kicker, { color: palette.sub, marginTop: 8 }]}>{WORDS.OTHER_DATES(caveat.later.length)}</Text>
          {caveat.later.map(item)}
        </>
      )}
    </>
  );
  if (caveat.kind === "inpart") return (
    <View testID="keep-caveat" style={{ marginTop: 8, marginHorizontal: gutter }}>
      <RegsPress copies testID="caveat-fold" accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} box={ROW} style={{ minHeight: 44, justifyContent: "center" }}>
        {/* (T60) the fold's mark is the set's expand / collapse, as every other fold's — not a typed ▶ / ▼ */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={16} />
          <Text style={[TYPE.regsBody, { color: palette.ink, flex: 1 }]}>{head}</Text>
        </View>
        {/* (T208) the areas are said on the head, so a rule of one area is never only behind the fold */}
        {caveat.areas && caveat.areas.length > 0 && (
          <Text testID="caveat-areas" style={[TYPE.metaBold, { color: palette.restricted, marginLeft: 22 }]}>{caveat.areas.join(" · ")}</Text>
        )}
      </RegsPress>
      {open && body}
    </View>
  );
  // (T623 F4) the part-closed warning: the closed colour and a body-weight heading, so it reads as a warning, not a note
  // (T1750) so does the note of a water closed to adults (Youth/Disabled Accompanied Water)
  const warn = caveat.kind === "partclosed" || (caveat.kind === "angler" && caveat.hot);
  return (
    <View testID="keep-caveat" style={{ marginTop: 8, marginHorizontal: gutter, paddingTop: 6, paddingBottom: 6, paddingLeft: 10,
                                        borderLeftWidth: 3, borderLeftColor: caveat.land === "park" ? palette.park : toneColour(palette, warnTone(warn, "restricted")) }}>
      <Text testID={`kicker:${caveat.kind}`} accessibilityRole="header"
            style={[warn ? TYPE.regsBodyBold : TYPE.metaBold, { color: toneColour(palette, warnTone(warn, "sub")), marginBottom: 2 }]}>{head}</Text>
      {body}
    </View>
  );
}

/**
 * (T318, owner 2026-10-31) THE TIMED CLOSURES AS LINES right under the year bar they apply to — no box, no heading: "Daylight
 * only: closed from 1 h after sunset to 1 h before sunrise", the rule-book link inline, the line opening its rule's sheet.
 * Core `timedLineText` words it.
 */
export function TimedLines({ caveat, palette, actions, hoursSaid = false, daylight = null }: { caveat: CaveatVM; palette: Palette; actions: KeepActions;
  /** (T473) the daylight-only item's open hours are said with the status: its rule words drop to a small secondary line */
  hoursSaid?: boolean;
  /** (T898) the day's sun at the water (`useDaylight`): each daylight-only item's closed hours, from ITS OWN offsets, said
   *  inside its rule line (core `timedLineText`), once per window (a second rule on the same night window: its words
   *  alone); null: the words alone (no sun point) */
  daylight?: DaylightAt | null }) {
  const said = new Set<string>();
  return (
    <View testID="keep-timed" style={{ marginHorizontal: GUTTER, marginTop: 6, rowGap: 2 }}>
      {[...caveat.items, ...(caveat.later ?? [])].map((x, i) => {
        const off = daylightOffsets(x), win = off ? `${off.after}/${off.before}` : "";
        const at = off && daylight && !said.has(win) ? daylight.closed(off.after, off.before) : null;
        if (at) said.add(win);
        const small = hoursSaid && !!off;
        const words = <Text selectable testID="keep-timed-line" style={small ? [TYPE.meta, { color: palette.sub }] : [TYPE.metaSemi, { color: palette.ink }]}>{timedLineText(x, at)}</Text>;
        return (
          <View key={i} testID="keep-timed-item" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 }}>
            {x.rule ? (
              <RegsPress copies accessibilityRole="button" onPress={() => actions.onSheet(OPEN.rule(x.rule!))} box={ROW} style={{ flexShrink: 1, minHeight: 32, justifyContent: "center" }}>{words}</RegsPress>
            ) : words}
            {x.book.length > 0 && <LineText line={x.book} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} />}
          </View>
        );
      })}
    </View>
  );
}

/**
 * (T2148, owner 2026-12-29: "B: one list at the top") THE RULES THAT START SOON, above the year bars: the bars' own title, then a
 * line a rule in the timed lines' look (its words open its sheet, the book link after them). Core `soonOf` picks and words them.
 */
function StartsSoon({ soon, palette, actions }: { soon: CaveatVM; palette: Palette; actions: KeepActions }) {
  return (
    <View testID="keep-soon" style={{ marginHorizontal: GUTTER, paddingTop: SPACE.s2, rowGap: SPACE.s1 }}>
      <Text testID="kicker:soon" accessibilityRole="header" style={[TYPE.sectionHead, { color: palette.ink }]}>{soon.title}</Text>
      {soon.items.map((x) => (
        <View key={x.rule} testID="keep-soon-item" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: SPACE.s2 }}>
          <RegsPress copies accessibilityRole="button" onPress={() => actions.onSheet(OPEN.rule(x.rule!))} box={ROW} style={{ flexShrink: 1, minHeight: 32, justifyContent: "center" }}>
            <LineText line={x.what} style={TYPE.metaSemi} color={palette.ink} palette={palette} actions={actions} />
            {x.where && <Text style={[TYPE.meta, { color: palette.sub }]}>{x.where}</Text>}
          </RegsPress>
          {x.book.length > 0 && <LineText line={x.book} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} />}
        </View>
      ))}
    </View>
  );
}

export function WhereNot({ whereNot, palette, actions }: { whereNot: WhereNotVM; palette: Palette; actions: KeepActions }) {
  return (
    <View testID="keep-wherenot" style={{ marginTop: 6, marginHorizontal: GUTTER, paddingTop: 10, paddingBottom: 6, borderTopWidth: 1, borderTopColor: palette.line2 }}>
      <Text testID="kicker:wherenot" accessibilityRole="header" style={[TYPE.kicker, { color: palette.sub, marginBottom: 2 }]}>{whereNot.heading}</Text>
      {whereNot.scope && <Text style={[TYPE.meta, { color: palette.sub }]}>{whereNot.scope}</Text>}
      {whereNot.items.map((x, i) => (
        <View key={i} style={{ paddingVertical: 3 }}>
          <LineText line={x.text} style={{ ...TYPE.meta, lineHeight: 17.47 }} color={palette.sub} palette={palette} actions={actions} />
        </View>
      ))}
    </View>
  );
}

export function PossessionRow({ possession, palette, actions }: { possession: PossessionVM; palette: Palette; actions: KeepActions }) {
  const narrow = useNarrowWindow();
  const stacked = useCappedScale() > LABEL_SCALE || narrow;
  return (
    <RegsPress copies testID="keep-possession" accessibilityRole="button" onPress={() => actions.onSheet(possession.open)} box={ROW}
               style={{ marginTop: 8, marginHorizontal: GUTTER, paddingVertical: 9, minHeight: 44, flexDirection: "row", alignItems: "center", borderTopWidth: 1.5, borderTopColor: palette.ink }}>
      <View style={{ flex: 1 }}>
        {/* (T1418) the label and the value side by side (the default size, as before); past LABEL_SCALE the value sits
            under the label, at the right, so no word breaks inside itself ("Possessio" / "n" at 2x) */}
        <View testID="keep-possession-line" style={stacked ? { alignItems: "stretch" } : { flexDirection: "row", alignItems: "center" }}>
          <Text style={[TYPE.regsBody, { color: palette.ink }, stacked ? null : { flex: 1 }]}>{possession.label}</Text>
          {!!possession.value && <Text style={[TYPE.regsBodyBold, { color: palette.ink }, stacked ? { textAlign: "right" } : null]}>{possession.value}</Text>}
        </View>
        {/* (T670 K1) the fish the value does not hold for, and the water's own possession limits: never only in the sheet */}
        {possession.also.map((t, i) => (
          <Text key={i} testID="keep-possession-also" style={[TYPE.meta, { color: palette.ink, marginTop: 3 }]}>{t}</Text>
        ))}
      </View>
      <View style={{ marginLeft: 8 }}><Chevron kind="next" colour={palette.sub} /></View>
    </RegsPress>
  );
}

/** A row's picture; a row with no picture (Crayfish, Protected species: thumb null) draws the prototype's silhouette
 *  (`.th.sil`: a line2 fish shape, no ground) — never a filled tile. Both carry `pic:` (rule 8 sees them). */
/** The fish picture's width and the gap beside it, px. (T1946) In a narrow window both give way, so the name's words stay whole. */
const useThumbRoom = (): { width: number; gap: number } => useNarrowWindow() ? { width: MIN_HIT, gap: SPACE.s1 } : { width: 64, gap: 10 };

function Thumb({ code, images, palette }: { code: string | null; images: FishImages | undefined; palette: Palette }) {
  const src = code ? images?.[code]?.[0]?.thumb : undefined;
  const { width } = useThumbRoom();
  return (
    <View testID={`pic:${src ? code : "none"}`} aria-hidden={!src || undefined} style={{ width, alignItems: "center" }}>
      {src ? <Image source={src} style={{ width, height: 32 }} resizeMode="contain" accessibilityIgnoresInvertColors />
        : (
          <Svg width={40} height={20} viewBox="0 0 64 32">
            <Path d="M6 16c7-8 18-11 29-9.5 7 1 12 4.5 16 9.5-4 5-9 8.5-16 9.5C24 27 13 24 6 16Zm45 0 9-7.5v15Z" fill={palette.line2} />
            <Circle cx={15} cy={14} r={1.6} fill={palette.tint} />
          </Svg>
        )}
    </View>
  );
}

/** (T221) A folded row of the at-a-glance table: its row (picture, name, the day's answer) and the card it opens. */
export interface GlanceFold {
  readonly key: string; readonly row: GlanceRowVM; readonly body: () => ReactNode;
  /** (T810 O, owner about 17:15 "Salmon + trout folds") the row's end is the expand / collapse arrow
   *  beside its value words, not the "Details" / "Hide" button; the Other fish list's own folds never set it */
  readonly arrow?: boolean;
}

/**
 * (T759, owner 2026-11-15: "mark the folded row") THE FOLDED SALMON ROW'S MARK when its card holds a DFO issue banner: a small
 * square badge in the banner's own attention colour (the bar down the banner's edge) with a "!", named by the banner's title, so the banner
 * is not missed while the card is folded. Square corners, no new words.
 */
function IssueMark({ palette }: { palette: Palette }) {
  return (
    <View testID="glance-issue" accessible accessibilityRole="image" accessibilityLabel={SALMON_ISSUE_WORDS.title}
          style={{ width: 18, height: 18, alignItems: "center", justifyContent: "center", backgroundColor: palette.attention }}>
      <Text importantForAccessibility="no" style={[TYPE.metaBold, { color: palette.card, lineHeight: 16 }]}>!</Text>
    </View>
  );
}

/**
 * (T221, owner 2026-10-28) A FOLDED ROW: drawn as an Other fish row — picture, name, a status word only where the whole
 * card has it (no count) — but its end is a "Details" button with the set's expand mark (not the sheet's ›), and a press opens its full
 * card in place under it (pressed again, "Hide", folds it). (T227) The whole row is the press, the button its visible mark.
 */
function FoldRow({ f, palette, images, coach }: { f: GlanceFold; palette: Palette; images?: FishImages;
  /** (T456) the walkthrough's key for this row: its Details is a step's control, and the walk sees it open */
  coach?: string }) {
  const [open, setOpen] = useState(false);
  const ring = useCoachTarget(coach);
  const tone = toneColour(palette, keepTone(f.row.tone));
  // (T227) nothing more to see: a plain row, its word and no "Details"
  if (f.row.fold === false) return (
    <View testID={`glance:${f.key}`} style={{ paddingHorizontal: GUTTER }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingVertical: 9, borderTopWidth: 1,
                     borderTopColor: palette.line }}>
        <Thumb code={f.row.thumb} images={images} palette={palette} />
        <Text style={[TYPE.regsBodySemi, { color: palette.ink, flex: 1 }]}>{f.row.name}</Text>
        {f.row.value && <Text testID={`st:${f.row.tone}`} style={[TYPE.regsBodyBold, { color: tone }]}>{f.row.value}</Text>}
        {/* (T907) no mark: the slot stays, so the value ends where the other rows' do */}
        <End />
      </View>
      {/* (T796) a rule-book closure says where it is from under the row: its words (page, line, dates), then its place */}
      {f.row.book?.map((b) => (
        <View key={b.words} testID="glance-book" style={{ paddingBottom: 9 }}>
          <Text selectable testID="glance-book-words" style={[TYPE.meta, { color: palette.ink }]}>{b.words}</Text>
          <Text selectable testID="glance-book-from" style={[TYPE.meta, { color: palette.sub, marginTop: 2 }]}>{b.from}</Text>
        </View>
      ))}
    </View>
  );
  if (f.arrow) return <ArrowFold f={f} open={open} setOpen={setOpen} ring={ring} tone={tone} palette={palette} images={images} />;
  return (
    <View testID={`glance:${f.key}`}>
      <View ref={ring} collapsable={false} style={{ paddingHorizontal: GUTTER }}>
        {/* (T405) named by what it shows ("Salmon closed Details"), open or folded by aria-expanded: a name that holds the
            visible words (WCAG 2.5.3), so a voice user's "Salmon" or "Details" finds it */}
        <RegsPress copies accessibilityRole="button" aria-expanded={open}
                   onPress={() => setOpen(!open)} box={ROW}
                   // (T227, owner 2026-10-28) the WHOLE row opens and folds it (Enter / Space too, role button): it shows it
                   // pressed and, on the web, under the pointer or the keyboard's focus
                   style={(st) => {
                     const lit = st.pressed || !!(st as { hovered?: boolean }).hovered || !!(st as { focused?: boolean }).focused;
                     return { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingVertical: 9, borderTopWidth: 1,
                              borderTopColor: palette.line, backgroundColor: lit ? palette.tint : "transparent" };
                   }}>
          <Thumb code={f.row.thumb} images={images} palette={palette} />
          {f.row.from ? (
            // (T892) a quota group from another water's tributary rule: said under its name, in the row's spoken words once
            <View style={{ flex: 1 }}>
              <Text style={[TYPE.regsBodySemi, { color: palette.ink }]}>{f.row.name}</Text>
              <Text testID="row-from" style={[TYPE.meta, { color: palette.sub, marginTop: 2 }]}>{f.row.from}</Text>
            </View>
          ) : <Text style={[TYPE.regsBodySemi, { color: palette.ink, flex: 1 }]}>{f.row.name}</Text>}
          {f.row.issue && <IssueMark palette={palette} />}
          {f.row.value && <Text testID={`st:${f.row.tone}`} style={[TYPE.regsBodyBold, { color: tone }]}>{f.row.value}</Text>}
          <View testID="glance-toggle" style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", minWidth: 84, gap: 4, paddingVertical: 4, paddingHorizontal: 8,
                                                 borderWidth: 1, borderColor: palette.ink, borderRadius: palette.r.box }}>
            {/* (owner 2026-10-28) the app's outline button: ink words, an ink 1 px outline, no accent (Button's ghost) */}
            <Text style={[TYPE.metaBold, { color: palette.ink }]}>{open ? GLANCE_WORDS.hide : GLANCE_WORDS.show}</Text>
            <Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={16} />
          </View>
        </RegsPress>
      </View>
      {open && <View testID={`glance-body:${f.key}`} style={{ paddingBottom: 12 }}>{f.body()}</View>}
    </View>
  );
}

/** (T810 O) the OS text scale from which the arrow fold's value goes under its name (spec 3.5: 200 % text) */
const FOLD_STACK_AT = 1.5;

/**
 * (T810 O, owner about 17:15 "Salmon + trout folds": "Both folded entries (salmon and trout) show their words + an arrow
 * instead of 'Details'") THE ARROW FOLD: picture, name, the value words (and their small date, the
 * trout fold's `DateSet.fold`), then the expand / collapse arrow beside them. The whole row stays the one 44 px press,
 * open or folded by aria-expanded; its spoken name is its visible words (WCAG 2.5.3) and, (T1673) where the row wears
 * DFO's mark, what the mark means, in its place; the arrow is a picture.
 * At large text, in a narrow window, or (T2120, ui-g-map 6) where the two do not fit side by side, the value goes under the name.
 */
function ArrowFold({ f, open, setOpen, ring, tone, palette, images }: {
  f: GlanceFold; open: boolean; setOpen: (v: boolean) => void; ring: ReturnType<typeof useCoachTarget>; tone: string;
  palette: Palette; images?: FishImages }) {
  const narrow = useNarrowWindow();
  const room = useThumbRoom();
  const scale = PixelRatio.getFontScale() || 1, window = useWindowDimensions().width, width = useContext(LayoutWidthContext) ?? window;
  const row = width - 2 * GUTTER, beside = row - room.width - END_W - 3 * room.gap - (f.row.issue ? MIN_HIT : 0);
  const stack = scale >= FOLD_STACK_AT || narrow
    || (width > 0 && !!f.row.value && !nameAndValueFit(f.row.name, f.row.value, TYPE.regsBody.fontSize, scale, beside, row));
  const value = (f.row.value || f.row.date) ? (
    <View testID="glance-value" style={stack ? { marginTop: 2 } : { flex: 1, minWidth: 0, alignItems: "flex-end" }}>
      {f.row.value && <Text testID={`st:${f.row.tone}`} style={[TYPE.regsBodyBold, { color: tone, ...(stack ? {} : { textAlign: "right" }) }]}>{f.row.value}</Text>}
      {f.row.date && <Text testID="glance-date" style={[TYPE.meta, { color: palette.sub, ...(stack ? {} : { textAlign: "right" }) }]}>{f.row.date}</Text>}
    </View>
  ) : null;
  return (
    <View testID={`glance:${f.key}`}>
      <View ref={ring} collapsable={false} style={{ paddingHorizontal: GUTTER }}>
        <RegsPress copies accessibilityRole="button" aria-expanded={open} accessibilityLabel={[f.row.name, f.row.from, f.row.issue ? SALMON_ISSUE_WORDS.title : null, f.row.value, f.row.date].filter(Boolean).join(" ")}
                   onPress={() => setOpen(!open)} box={ROW}
                   style={(st) => {
                     const lit = st.pressed || !!(st as { hovered?: boolean }).hovered || !!(st as { focused?: boolean }).focused;
                     return { flexDirection: "row", alignItems: "center", gap: room.gap, minHeight: 44, paddingVertical: 9, borderTopWidth: 1,
                              borderTopColor: palette.line, backgroundColor: lit ? palette.tint : "transparent" };
                   }}>
          <Thumb code={f.row.thumb} images={images} palette={palette} />
          {/* the name keeps its own width (up to half the row); a long value or date wraps under itself, not the name */}
          <View style={stack ? { flex: 1, minWidth: 0 } : { flexShrink: 0, maxWidth: "50%" }}>
            <Text style={[TYPE.regsBodySemi, { color: palette.ink }]}>{f.row.name}</Text>
            {/* (T892) every row of the table rests on another water's row carried down to its tributaries: said once, here */}
            {f.row.from && <Text testID="row-from" style={[TYPE.meta, { color: palette.sub, marginTop: 2 }]}>{f.row.from}</Text>}
            {stack && value}
          </View>
          {f.row.issue && <IssueMark palette={palette} />}
          {!stack && (value ?? <View style={{ flex: 1 }} />)}
          <End><View testID="glance-arrow"><Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={END_W} /></View></End>
        </RegsPress>
      </View>
      {open && <View testID={`glance-body:${f.key}`} style={{ paddingBottom: 12 }}>{f.body()}</View>}
    </View>
  );
}

/**
 * (T531) A block's species: its folded rows, then the Other fish rows and their status key — no heading, no rule of its own,
 * so it sits under the calendar it belongs to (or, in `OtherFish`, under "Species and limits").
 */
export function SpeciesRows({ rows, keys, palette, actions, images, folds = [] }: {
  rows: readonly OtherFishRowVM[]; keys: readonly OtherFishKeyVM[]; palette: Palette; actions: KeepActions; images?: FishImages;
  folds?: readonly GlanceFold[];
}) {
  const tone = (t: OtherFishRowVM["tone"]) => toneColour(palette, keepTone(t));
  const room = useThumbRoom();
  return (
    <View testID="species-rows">
      {/* (T1494, owner 2026-12-09 "removes the little headers in the species table") no group labels over the rows: each row
          keeps its own fish picture and name */}
      {folds.map((f) => (
        <Fragment key={f.key}>
          <FoldRow f={f} palette={palette} images={images}
                   coach={f.key === "salmon" ? "regs:salmon"
                     // (T810 O) the trout table's one fold where it is drawn, else the first group's
                     : f === (folds.find((x) => x.key === "trout") ?? folds.find((x) => x.key.startsWith("group:"))) ? "regs:trout" : undefined} />
        </Fragment>
      ))}
      <View style={{ paddingHorizontal: GUTTER }}>
      {rows.map((o) => {
        const line = { flexDirection: "row", alignItems: "center", gap: room.gap, minHeight: 44 } as const;
        const rest = (
          <>
          <NameValue name={o.name} fontSize={TYPE.regsBody.fontSize} gap={room.gap} value={
            <Text testID={`st:${o.tone}`} style={[TYPE.regsBodyBold, { color: tone(o.tone) }]}>
              {o.value}{o.sizeHint ? <Text style={[TYPE.metaSemi, { color: palette.sub }]}>{` ${o.sizeHint}`}</Text> : null}
            </Text>}>
            {/* (T907, owner 2026-11-19 ~06:50) no B.C. / DFO tag on a row: the calendar heads carry it */}
            <Text style={[TYPE.regsBody, { color: palette.ink }]}>{o.name}</Text>
            {/* its weekdays, or (T1877) the last day of a limit that ends while the water stays open: never both (`untilOf`) */}
            {(o.week ?? o.until) && <Text style={[TYPE.metaSemi, { color: palette.sub, marginTop: 2 }]}>{o.week ?? o.until}</Text>}
            {/* (T797 E5, owner 2026-12-07 "A: line under name") the row's stored size limit, whole, in grey */}
            {o.sizes?.map((s, i) => (
              <Text key={`size${i}`} testID="otherfish-size" style={[TYPE.meta, { color: palette.sub }]}>{s}</Text>
            ))}
            {/* (T892) another water's row carried down to its tributaries answers this row: said under the name */}
            {o.from && <Text testID="row-from" style={[TYPE.meta, { color: palette.sub, marginTop: 2 }]}>{o.from}</Text>}
            {/* (T670 K2) the row's fish its number does not hold for: said on the row, in the status colour, never only in the sheet */}
            {o.back.map((b, i) => (
              <Text key={i} testID={`otherfish-back:${b.status}`} style={[TYPE.metaSemi, { color: tone(b.status), marginTop: 2 }]}>{b.says}</Text>
            ))}
          </NameValue>
          <End><Chevron kind="next" colour={palette.sub} size={16} /></End>
          </>
        );
        const thumb = <Thumb code={o.thumb} images={images} palette={palette} />;
        // (T1551, owner 2026-12-13 "C sub-line") the licence line is a sub-line of the row's own text, under its last line,
        // beside the picture; a row with no picture keeps it under the row, in line with the picture column
        const STAMP_INSET = room.width + room.gap;
        const sub = !!o.id && o.stamps.length > 0;
        const stampLines = (inRow: boolean) => o.stamps.map((s, i) => (
          <View key={`${o.open}|s${i}`} testID="otherfish-stamp"
                style={inRow ? null : { marginLeft: STAMP_INSET, marginTop: -SPACE.s1, marginBottom: SPACE.s1 }}>
            <LineText line={s} style={inRow ? TYPE.meta : TYPE.duty} color={inRow ? palette.sub : palette.ink} palette={palette} actions={actions} linkStyle={TYPE.metaBold} />
          </View>));
        const row = o.id ? (
          <View key={o.open} testID={`otherfish:${o.open}`} style={{ ...line, paddingVertical: 9, borderTopWidth: 1, borderTopColor: palette.line, alignItems: sub ? "flex-start" : "center" }}>
            <RegsPress testID={`otherfish-id:${o.open}`} accessibilityRole="button" accessibilityLabel={WORDS.LOOKS_LIKE(o.name)} box={{ w: room.width, h: 44 }}
                       onPress={() => actions.onSheet(o.id!)} style={{ minHeight: 44, justifyContent: "center" }}>{thumb}</RegsPress>
            {sub ? (
              <View style={{ flex: 1 }}>
                <RegsPress copies testID={`otherfish-src:${o.open}`} accessibilityRole="button" onPress={() => actions.onSheet(o.open)} box={ROW}
                           style={line}>{rest}</RegsPress>
                {stampLines(true)}
              </View>
            ) : (
              <RegsPress copies testID={`otherfish-src:${o.open}`} accessibilityRole="button" onPress={() => actions.onSheet(o.open)} box={ROW}
                         style={{ ...line, flex: 1 }}>{rest}</RegsPress>
            )}
          </View>
        ) : (
        <RegsPress copies key={o.open} accessibilityRole="button" onPress={() => actions.onSheet(o.open)} box={ROW}
                   style={{ ...line, paddingVertical: 9, borderTopWidth: 1, borderTopColor: palette.line }}>
          {thumb}{rest}
        </RegsPress>);
        // (T1031, owner 2026-11-22) two presses, one sheet: the picture opens the row's species sheet on Identification, the
        // rest of the row on Sources; a row with no picture is one press, on Sources.
        // prototype .ostamps (rows 32): the row's stored licence documents under it, each "You need <document ›> <when>"
        return [row, ...(sub ? [] : stampLines(false))];
      })}
      {keys.length > 0 && (
        // (T500) only the word and its ⓘ: the definition (k.says, the glossary's) opens from the ⓘ, not printed here
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: palette.line }}>
          {keys.map((k) => (
            <Text key={k.status} style={[TYPE.meta, { color: palette.sub, marginBottom: 6 }]}>
              <Text testID={`st:${k.status}`} style={[TYPE.metaBold, { color: toneColour(palette, releaseKeyTone(k.status)) }]}>{k.status}</Text>
              {" "}
              <TermText ids={[k.term]} palette={palette} actions={actions} />
            </Text>
          ))}
        </View>
      )}
      </View>
    </View>
  );
}

export function OtherFish({ rows, keys, palette, actions, images, folds = [] }: {
  rows: readonly OtherFishRowVM[]; keys: readonly OtherFishKeyVM[]; palette: Palette; actions: KeepActions; images?: FishImages;
  /** (T221) the at-a-glance table's folded rows (Salmon, the quota groups), drawn first; then the table heads "Species and limits" */
  folds?: readonly GlanceFold[];
}) {
  return (
    <View testID="keep-otherfish" style={{ paddingTop: 18, paddingBottom: 4, marginTop: 14, borderTopWidth: 1.5, borderTopColor: palette.ink }}>
      <Text accessibilityRole="header" style={[TYPE.sectionHead, { color: palette.ink, marginBottom: 8, paddingHorizontal: GUTTER }]}>
        {folds.length ? GLANCE_WORDS.head : WORDS.OTHER_FISH}
      </Text>
      <SpeciesRows rows={rows} keys={keys} palette={palette} actions={actions} images={images} folds={folds} />
    </View>
  );
}

export function OutsideFoot({ text, palette }: { text: string; palette: Palette }) {
  return <Text testID="keep-outside" style={[TYPE.regsBody, { color: palette.sub, margin: GUTTER }]}>{text}</Text>;
}
