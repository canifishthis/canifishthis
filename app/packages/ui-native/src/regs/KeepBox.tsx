/**
 * (T829, owner 2026-11-16: "B: trout keep box") THE KEEP BOX and the RELEASE / CLOSED GROUPS of the trout table (spec
 * 3.1 – 3.2, now `docs/design/trout-table-contract.md` section 3), built first for the salmon card and adopted by
 * the trout table (ticket O), so there is one component, not two. Props are the contract's Box / TRow / Band fields
 * (`trout-table-contract.md` 2.3; core `TroutBox`, `TroutRow`, `TroutBand`) plus the DateSet text that lands on each cell
 * and the fish picture the caller resolves.
 *
 *  (T2144, owner 2026-12-29, "ui-late-tables2: C, cards on grey") THE STYLE: each group of rows is a card on the tint; fish names bold, sizes
 *  regular with their inches small and quiet (`Size`), no tile behind a picture and no arrow in it; a limit shared by rows stands beside
 *  them after one heavy line, and "counts toward the 2" (`upto`) is quiet. The layout below is unchanged.
 *
 *  - KeepBox: one tint block, no outline. A strip across the top (the head, the filled label, the strip sentence; then the
 *    trout box's possession line on its own line, its notes, the strip date), the rows and their right band on the card colour: an
 *    `own` / `shared` / `possession` / `size` band spans the FULL height of its rows, from the top of its first
 *    to the bottom of its last, its words at the top (owner 2026-11-18, round 4), the free words of an `upto` band beside
 *    each row, a band's date small under its words; a nested band (trout 4 `Box.inner`) INSIDE its band, under a
 *    hairline, beside just its rows, its words at its top.
 *  - ShutGroup: under the box, no fill, faded pictures, ONE column word for the whole group ("↩ Release", "✕ Closed"),
 *    its date small under the word.
 *
 * Two text sizes (spec 3.2): today's rule is the bigger ink (bold: the names, the head, band text, the column word); a coming
 * change or a quiet line is the smaller regular face in the quiet colour, on its own line. Tokens only (light, dark, cvd).
 * Large text (OS scale ≥ `FOLD_AT`) or a narrow window (T2011): the right band folds away — each band's words become a bold line under its last
 * row (a nested band's first, then its band's), a shared band's rows joined by a left rail — and the column word becomes a line above its group, so nothing
 * scrolls sideways at 360 px. Every word drawn is the caller's (Python's payload, or core's words); the app joins none
 * but the shape marks ↩ / ✕. Each row reads as ONE label, its texts joined in payload order (contract 2.8).
 */
import type { ReactNode } from "react";
import { Image, PixelRatio, View, type ImageSourcePropType } from "react-native";
import { keepRowLabel, WORDS, type TroutBand, type TroutBox, type TroutRow } from "@app/core";
import { Text } from "../Text";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import { Badge } from "../Badge";
import { RegsPress } from "./RegsPress";
import { useNarrowWindow } from "../NameValue";
import { keepTone } from "@app/core";
import { toneColour } from "../tone";

/** the OS text scale from which the right band folds into lines under the rows (spec 3.5: 200 % text) */
const FOLD_AT = 1.5;
/** the right band's width: the white box (spec: 84–104 px) and its tint margin */
const BAND_W = 112;
const TILE = { w: 64, h: 32 } as const;

/** the two text sizes (spec 3.2), the fish's name above them */
//   (T810 cutover) both on the page's own type scale (style-tokens: 12.5 / 15 / 17 / 26): now = the page's bold body,
//   next = its meta line, so the table adds no size of its own
const NAME = TYPE.regsBodyBold;
const NOW = TYPE.regsBodyBold;
const NEXT = TYPE.meta;

/** (T2144) A size in regular type, its inches small and quiet: "30 cm (11.8 in) or longer". The words stay one text. */
function Size({ text, palette, testID }: { text: string; palette: Palette; testID: string }) {
  return (
    <Text selectable testID={testID} style={{ ...TYPE.regsBody, color: palette.ink }}>
      {text.split(/(\([^)]*\bin\))/).map((p, i) => (i % 2 ? <Text key={i} style={{ ...NEXT, color: palette.sub }}>{p}</Text> : p))}
    </Text>
  );
}

/** A row's picture: the fish's look (`source`, none: a plain tile), what it opens and its name for a screen reader. */
export interface KeepPic {
  readonly source?: ImageSourcePropType;
  readonly label: string;
  readonly testID: string;
  readonly onPress?: () => void;
}
/** One row: the TRow's drawn fields, its DateSet row text, its picture (null: a mark tile, for a line with no fish). */
export type KeepRowVM = Pick<TroutRow, "key" | "name" | "label" | "sub" | "lines" | "quiet"> & {
  readonly date?: string | null;
  readonly pic: KeepPic | null;
  /** (T810 O) a twin row's origin (`TRow.origin`), the word itself beside the name, as a badge (G2 Q9: "hatchery"
   *  filled, "wild" outlined); absent or null: none */
  readonly origin?: string | null;
  /** (T810 O) the row's screen-reader label as core joined it (`TroutRowVM.a11y`, N's golden); absent: joined here */
  readonly a11y?: string;
  /** (T907) the row's tributary source (`TRow.tag`, "Trout Lake’s tributaries"), a tag beside the name in the box tag's
   *  look ("Lake’s rule"); absent or null: none */
  readonly tag?: string | null;
  /** (T1031) the row's own press beside its picture's: the fish's species sheet on Sources (its picture opens it on
   *  Identification, `pic.onPress`). Absent: the whole row is the picture's press, as before */
  readonly open?: () => void;
  /** (T1563) the row's stamp sub-line, drawn under the row (a sibling of its presses, never inside them); absent: none */
  readonly extra?: ReactNode;
};
/** One band of the right column, with its DateSet band text. */
export type KeepBandVM = Pick<TroutBand, "from" | "to" | "text" | "kind"> & { readonly date?: string | null };

/** (spec 3.5) large text folds the right band away; re-read when the OS text size changes. (T2011) So does a window too narrow for two
 *  columns (a phone's browser at 200 % page zoom): the band kept its 112 px and a size limit stood one letter under another */
function useFolded(): boolean {
  const narrow = useNarrowWindow();
  return (PixelRatio.getFontScale() || 1) >= FOLD_AT || narrow;
}

/** a row's one label, its texts in payload order (contract 2.8): name, label, tag, its group's word (and the group's date, where the
 *  row has none), sub, lines, quiet, band text, date — each text a pause of its own (". " between, a text's own closing stop kept) */
const rowLabel = (r: KeepRowVM, state: readonly string[], band: readonly string[]) =>
  keepRowLabel([r.name, r.label, r.tag, ...state, r.sub, ...r.lines, ...r.quiet, ...band, r.date]);

/** The label ("Hatchery only") as a strong `Badge`, or (`outline`) a quiet one: one size, no fill (T1395). The word is the
 *  payload's, drawn as is (the badge sets it in capitals; the printed word keeps its `kicker:badge` anchor). */
function Label({ text, palette, outline = false, testID = "keep-label" }: { text: string; palette: Palette; outline?: boolean; testID?: string }) {
  return (
    <Badge palette={palette} look={outline ? "quiet" : "strong"} label={text} testID={testID} textTestID="kicker:badge" />
  );
}

/** (T907) WHOSE RULE, AS A TAG: the box's own-water tag ("Lake’s rule", in the strip): the kicker face in the accent
 *  colour, a 1 px accent outline. A row's tributary source is `RowTag` (round 2). The word is the payload's, drawn as is. */
function Tag({ text, palette, testID }: { text: string; palette: Palette; testID: string }) {
  return (
    <Badge palette={palette} label={text} testID={testID} textTestID="kicker:tag" />
  );
}

/** (T907 round 2, owner 2026-11-19 ~12:27: "the tag neds to be improved... the baddly formattred double line tag is nasty
 *  looking"; ~12:50 on the round-2 pictures: "muted grey not purple idea same size as the dates text") A ROW'S TRIBUTARY
 *  SOURCE ("Trout Lake’s tributaries"), its own line under the fish's name, in the row's date line's face and muted
 *  colour (`NEXT`, `palette.sub`, as `keep-row-date` "until Mar 31") with a short rule of that colour on its left: no
 *  capitals, no tracking, no box, so a typical name reads on one line beside the picture at 390 px and a long one wraps
 *  as plain lines on the one rule. The box head's own-water tag ("Lake’s rule") stays the outlined kicker (`Tag`). The
 *  word is the payload's, drawn as is. */
function RowTag({ text, palette }: { text: string; palette: Palette }) {
  return (
    <View testID="keep-row-tag" style={{ alignSelf: "flex-start", marginTop: 2, borderLeftWidth: 2, borderLeftColor: palette.sub, paddingLeft: 6 }}>
      <Text testID="keep-row-tag-text" style={{ ...NEXT, color: palette.sub }}>{text}</Text>
    </View>
  );
}

/** (T810, owner G2 Q9) a twin row's origin word as a badge: "hatchery" FILLED, as the Hatchery only label; "wild"
 *  OUTLINED. The word is the row's `origin`, unchanged; only its look follows it. */
const OriginBadge = ({ origin, palette }: { origin: string; palette: Palette }) =>
  <Label text={origin} palette={palette} outline={origin !== "hatchery"} testID="keep-origin" />;

/** The row's picture on its tint tile (owner 2026-11-17 23:29 "Keep the tile (Recommended)", as in the R picture pack 21:33: palette ALLOW `keep-tile`), or the group's
 *  mark. Not a press: the whole row is (`Row`). */
function Tile({ pic, mark, faded, palette }: { pic: KeepPic | null; mark: { s: string; colour: string } | null; faded: boolean; palette: Palette }) {
  return (
    <View testID={pic?.testID} style={{ minHeight: 44, paddingTop: 4 }}>
    <View testID="keep-tile" style={{ width: TILE.w, height: TILE.h, alignItems: "center", justifyContent: "center" }}>
      {pic?.source ? <Image testID="keep-look" source={pic.source} style={{ width: TILE.w, height: TILE.h, opacity: faded ? 0.6 : 1 }}
                            resizeMode="contain" accessibilityIgnoresInvertColors />
        : pic ? <View testID="keep-look" style={{ width: TILE.w, height: TILE.h, backgroundColor: palette.line2, opacity: faded ? 0.6 : 1 }} />
        : mark ? <Text aria-hidden style={{ ...TYPE.regsBodyBold, color: mark.colour }}>{mark.s}</Text> : null}
    </View>
    </View>
  );
}

/** One row: picture, then the name (with its filled label), sub, today's lines, the quiet lines, the row's date. A row
 *  whose picture opens a sheet IS the press (build spec P: "Opened from a row press"), named by its one label (contract
 *  2.8, N's golden), so the label holds only the press's own words (a11y: no label over text outside a press); a row
 *  that opens nothing carries no label and its texts read one by one. */
function RowBody({ r, palette, faded, mark, first, under, state = [], band, testID }: {
  r: KeepRowVM; palette: Palette; faded: boolean; mark: { s: string; colour: string } | null; first: boolean;
  /** (large text) the band's words, drawn as bold lines under this row, with their date */
  under: readonly KeepBandVM[];
  /** (T2013) the word of a release or closed group and its date, said by EVERY row of it, right after the fish: each row is a press of its
   *  own, and a closed fish that did not say so was heard as "30 cm or more to keep" */
  state?: readonly string[]; band: readonly string[]; testID: string }) {
  // (T2011) in a narrow window the words go under the picture too: beside it "Cutthroat" has 50 px
  const flexDirection = useNarrowWindow() ? "column" : "row";
  const style = { flexDirection, columnGap: 6, paddingVertical: 4, paddingLeft: 4, minHeight: 44,
                  ...(first ? {} : { borderTopWidth: 1, borderTopColor: palette.line }) } as const;
  const tile = <Tile pic={r.pic} mark={mark} faded={faded} palette={palette} />;
  const words = (
      <View style={{ ...(flexDirection === "row" ? { flex: 1 } : {}), minWidth: 0, paddingVertical: 2, paddingRight: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 2 }}>
          <Text testID="keep-name" style={{ ...NAME, ...(faded ? { fontFamily: TYPE.regsBody.fontFamily } : {}), color: palette.ink }}>{r.name}</Text>
          {r.origin && <OriginBadge origin={r.origin} palette={palette} />}
          {r.label && <Label text={r.label} palette={palette} />}
        </View>
        {/* (T907) another water's row carried down to its tributaries sets this row: its source on a line of its own */}
        {r.tag && <RowTag text={r.tag} palette={palette} />}
        {r.sub && <Text selectable testID="keep-sub" style={{ ...NEXT, color: palette.sub }}>{r.sub}</Text>}
        {r.lines.map((l) => <Size key={l} text={l} palette={palette} testID="keep-line" />)}
        {r.quiet.map((l) => <Text selectable key={l} testID="keep-quiet" style={{ ...NEXT, color: palette.sub }}>{l}</Text>)}
        {r.date && <Text selectable testID="keep-row-date" style={{ ...NEXT, color: palette.sub }}>{r.date}</Text>}
        {under.map((b) => (
          <View key={`${b.from}:${b.text}`} testID="keep-band-line">
            <Text selectable style={{ ...NOW, color: palette.ink }}>{b.text}</Text>
            {b.date && <Text selectable style={{ ...NEXT, color: palette.sub }}>{b.date}</Text>}
          </View>
        ))}
      </View>
  );
  // (T1031, owner 2026-11-22) two presses, one sheet: the picture opens the fish's species sheet on Identification (named
  // as the picture is: "<fish> — what it looks like"), the rest of the row on Sources (named by the row's one label)
  // (review 3) the row's padding sits inside each press, so each press itself holds the 44 px it declares
  if (r.pic?.onPress && r.open) {
    const { paddingVertical, minHeight, ...line } = style, own = { paddingVertical, minHeight } as const;
    return (
      <View testID={`${testID}:line`} style={line}>
        <RegsPress testID={`${testID}:id`} accessibilityRole="button" accessibilityLabel={r.pic.label} box={{ w: TILE.w, h: minHeight }}
                   onPress={r.pic.onPress} style={own}>{tile}</RegsPress>
        <RegsPress testID={testID} accessibilityRole="button" accessibilityLabel={r.a11y ?? rowLabel(r, state, band)} box={{ w: 44, h: minHeight }}
                   onPress={r.open} style={{ ...own, ...(flexDirection === "row" ? { flex: 1 } : {}), minWidth: 0, flexDirection }}>{words}</RegsPress>
      </View>
    );
  }
  return r.pic?.onPress ? (
    <RegsPress testID={testID} accessibilityRole="button" accessibilityLabel={r.a11y ?? rowLabel(r, state, band)} box={{ w: TILE.w, h: 44 }}
               onPress={r.pic.onPress} style={style}>{tile}{words}</RegsPress>
  ) : <View testID={testID} style={style}>{tile}{words}</View>;
}

/** One row, and (T1563) the stamp sub-line under it. */
function Row(p: Parameters<typeof RowBody>[0]) {
  return p.r.extra ? <View><RowBody {...p} />{p.r.extra}</View> : <RowBody {...p} />;
}

/** A band's words, with its date small under them. */
function Words({ b, palette, testID }: { b: KeepBandVM; palette: Palette; testID: string }) {
  return (
    <>
      <Text selectable testID={`${testID}-text`} style={b.kind === "upto" ? { ...NEXT, color: palette.sub } : { ...TYPE.regsBodySemi, color: palette.ink }}>{b.text}</Text>
      {b.date && <Text selectable testID={`${testID}-date`} style={{ ...NEXT, color: palette.sub, marginTop: 4 }}>{b.date}</Text>}
    </>
  );
}

/** The right band's cell beside one stretch of a group's rows (a group is one stretch, or, where a nested band sits,
 *  the stretches before, inside and after it). An `upto` band: its free words. Any other band: one slice of its ONE
 *  column, the slices flush so its heavy line runs the group's full height, its words in the first slice only; a nested band's
 *  words under a hairline in the slice beside its rows, with a second one where the group goes on below them. No band: an empty cell (salmon: an open species with no number). */
function BandCell({ b, nest, first, last, palette }: {
  b: KeepBandVM | null; nest: KeepBandVM | null; first: boolean; last: boolean; palette: Palette }) {
  if (!b) return <View testID="keep-band-empty" style={{ width: BAND_W }} />;
  if (b.kind === "upto")
    return (
      <View testID="keep-band" style={{ width: BAND_W, paddingLeft: 10, paddingRight: 6, paddingVertical: 6 }}>
        <View testID="keep-band-free"><Words b={b} palette={palette} testID="keep-band" /></View>
      </View>
    );
  return (
    <View testID={first ? "keep-band" : "keep-band-more"} style={{ width: BAND_W, borderLeftWidth: 3, borderLeftColor: palette.ink }}>
      <View testID={first ? "keep-band-box" : "keep-band-box-more"}
            style={{ flex: 1, paddingLeft: 8, paddingRight: 6, paddingTop: first ? 6 : 0, paddingBottom: last ? 6 : 0 }}>
        {first && <Words b={b} palette={palette} testID="keep-band" />}
        {nest && (
          <View testID="keep-inner" style={{ flex: 1, borderTopWidth: 1, borderTopColor: palette.line2, paddingTop: 5, marginTop: first ? 6 : 0,
                                              ...(last ? {} : { borderBottomWidth: 1, borderBottomColor: palette.line2 }) }}>
            <Words b={nest} palette={palette} testID="keep-inner" />
          </View>
        )}
      </View>
    </View>
  );
}

/** the rows cut into the band's groups: each band's rows beside its one cell; an `upto` band one cell per row; a row no
 *  band covers beside an empty cell (salmon: an open species with no number of its own) */
function groupsOf(n: number, bands: readonly KeepBandVM[]): { from: number; to: number; band: KeepBandVM | null }[] {
  const out: { from: number; to: number; band: KeepBandVM | null }[] = [];
  for (let i = 0; i < n;) {
    const b = bands.find((x) => x.from <= i && i <= x.to) ?? null;
    if (b && b.kind !== "upto") { out.push({ from: i, to: b.to, band: b }); i = b.to + 1; } else { out.push({ from: i, to: i, band: b }); i++; }
  }
  return out;
}

/** a group's rows cut at its nested bands: the stretches before, inside and after each (in row order) */
function stretchesOf(from: number, to: number, inner: readonly KeepBandVM[]): { from: number; to: number; nest: KeepBandVM | null }[] {
  const out: { from: number; to: number; nest: KeepBandVM | null }[] = [];
  for (let i = from; i <= to;) {
    const y = inner.find((x) => x.from === i);
    if (y) { out.push({ from: i, to: y.to, nest: y }); i = y.to + 1; continue; }
    const next = Math.min(to + 1, ...inner.filter((x) => x.from > i).map((x) => x.from));
    out.push({ from: i, to: next - 1, nest: null }); i = next;
  }
  return out;
}

export function KeepBox({ head, label, aside, strip, possession = null, tag, notes = [], date, rows, bands, inner = [], palette, testID = "keep-box" }:
  Pick<TroutBox, "label" | "strip" | "tag"> & {
    /** (T1552, owner 2026-12-13) a link that explains the label, drawn right beside it ("How to tell a hatchery fish ›"); wraps under the
     *  label when the row is too narrow. Only with a label; absent: none */
    readonly aside?: { readonly text: string; readonly testID: string; readonly onPress: () => void } | null;
    /** the box's head ("Keep 5 in all"; the salmon card: DFO's day total), null: no strip */
    readonly head: string | null;
    /** (T810 G2 Q4) the trout box's possession line, on its own line directly under the top line; absent: none */
    readonly possession?: string | null;
    /** lines the strip carries under its sentence (the salmon card: the total's period limits, a water system's limit) */
    readonly notes?: readonly string[];
    /** DateSet.box: the strip date, when every row of the box shares it */
    readonly date?: string | null;
    readonly rows: readonly KeepRowVM[]; readonly bands: readonly KeepBandVM[];
    /** (trout 4) the nested bands (`Box.inner`): each inside one band's white box, over just its rows; absent: none */
    readonly inner?: readonly KeepBandVM[];
    readonly palette: Palette; readonly testID?: string }) {
  const folded = useFolded();
  const groups = groupsOf(rows.length, bands);
  const hasStrip = !!(head || label || strip || possession || tag || notes.length || date);
  return (
    <View testID={testID} style={{ backgroundColor: palette.tint, padding: 8, marginTop: 6 }}>
      {hasStrip ? (
        <View testID="box-strip" style={{ paddingBottom: 8, paddingHorizontal: 2 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 2 }}>
            {head && <Text selectable testID="keep-head" style={{ ...TYPE.headerName, color: palette.ink }}>{head}</Text>}
            {label && <Label text={label} palette={palette} />}
            {label && aside && (
              <RegsPress testID={aside.testID} accessibilityRole="button" onPress={aside.onPress} box={{ w: 44, h: 32 }} style={{ minHeight: 32, justifyContent: "center" }}>
                <Text style={[TYPE.metaBold, { color: palette.accent }]}>{aside.text}</Text>
              </RegsPress>
            )}
            {strip && <Size text={strip} palette={palette} testID="keep-strip-text" />}
            {tag && <Tag text={tag} palette={palette} testID="keep-tag" />}
          </View>
          {possession && <Text selectable testID="keep-possession" style={{ ...NOW, color: palette.ink, marginTop: 2 }}>{possession}</Text>}
          {notes.map((l) => <Text selectable key={l} testID="keep-strip-note" style={{ ...NOW, color: palette.ink, marginTop: 2 }}>{l}</Text>)}
          {date && <Text selectable testID="keep-strip-date" style={{ ...NEXT, color: palette.sub, marginTop: 2 }}>{date}</Text>}
        </View>
      ) : null}
      {groups.map((g, gi) => {
        const shared = g.to > g.from, before = groups[gi - 1];
        // rows that share a limit are a card of their own, and so is what stands between two such cards; single rows run on in one
        const parted = !!before && (shared || before.to > before.from);
        const nests = g.band && g.band.kind !== "upto" ? inner.filter((y) => g.from <= y.from && y.to <= g.to) : [];
        const parts = stretchesOf(g.from, g.to, nests);
        return (
          <View key={`${g.from}`} testID="box-group" style={{ backgroundColor: palette.card, ...(parted ? { marginTop: 8 } : before ? { borderTopWidth: 1, borderTopColor: palette.line } : null) }}>
            {parts.map((p, pi) => (
              <View key={`${p.from}`} testID="box-stretch" style={{ flexDirection: "row" }}>
                <View style={{ flex: 1, minWidth: 0, backgroundColor: palette.card,
                               ...(folded && shared ? { borderLeftWidth: 3, borderLeftColor: palette.line2 } : {}) }}>
                  {rows.slice(p.from, p.to + 1).map((r, k) => {
                    const i = p.from + k, last = i === g.to, nestEnd = p.nest !== null && i === p.to;
                    return (
                      <Row key={r.key} r={r} palette={palette} faded={false} mark={null} first={i === g.from} testID="keep-row"
                           band={[...(g.band && (g.band.kind === "upto" || last) ? [g.band.text, ...(g.band.date ? [g.band.date] : [])] : []),
                                  ...(nestEnd ? [p.nest!.text] : [])]}
                           under={folded ? [...(nestEnd ? [p.nest!] : []), ...(g.band && last ? [g.band] : [])] : []} />
                    );
                  })}
                </View>
                {!folded && <BandCell b={g.band} nest={p.nest} first={pi === 0} last={pi === parts.length - 1} palette={palette} />}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const MARK = { release: WORDS.RELEASE_MARK, closed: WORDS.CLOSED_MARK, other: null } as const;

/**
 * The release or closed group under the keep box (contract Box kind "release" / "closed"; the salmon card's "check DFO"
 * and "varies" rows are `other`: their own word, no mark, the quiet colour). One column word for the whole group.
 */
export function ShutGroup({ kind, head, date, rows, palette, testID = `keep-${kind}` }: {
  readonly kind: "release" | "closed" | "other"; readonly head: string; readonly date?: string | null;
  readonly rows: readonly KeepRowVM[]; readonly palette: Palette; readonly testID?: string }) {
  const folded = useFolded();
  const colour = toneColour(palette, keepTone(kind, "sub"));
  const mark = MARK[kind];
  const word = (
    <View testID="keep-col">
      <Text testID="keep-col-word" style={{ ...NOW, fontFamily: TYPE.regsBodyBold.fontFamily, color: colour }}>
        {/* the release / closed word is a status word, as the old card's (`st:<kind>`, palette rule 3; rule 9 bold) */}
        {kind === "other" ? `${head}` : <Text testID={`st:${kind}`} style={{ ...NOW, fontFamily: TYPE.regsBodyBold.fontFamily, color: colour }}>
          {mark ? `${mark} ` : ""}{head}</Text>}
      </Text>
      {date && <Text selectable testID="keep-col-date" style={{ ...NEXT, color: palette.sub, marginTop: 2 }}>{date}</Text>}
    </View>
  );
  return (
    <View testID={testID} style={{ marginTop: 8 }}>
      {folded && <View style={{ paddingBottom: 4 }}>{word}</View>}
      <View style={{ flexDirection: "row" }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {rows.map((r, k) => (
            <Row key={r.key} r={r} palette={palette} faded mark={mark ? { s: mark, colour } : null} first={k === 0} testID="keep-row" under={[]}
                 state={[head, ...(date && !r.date ? [date] : [])]} band={[]} />
          ))}
        </View>
        {!folded && (
          <View style={{ width: BAND_W - 12, paddingLeft: 10, paddingVertical: 6, borderLeftWidth: 1, borderLeftColor: palette.line2 }}>{word}</View>
        )}
      </View>
    </View>
  );
}
