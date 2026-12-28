/**
 * One g28 group (T26 shapes, drawn for T21): the head (title + scope kicker, form a's share lead over "of the" root total,
 * or the root total), the origin block, the quota tree (tiers with their numbers big, the size band, kind rows with the
 * size chip, qualifiers, pictures, also-counts, duty, presence), the not-kept lines, the examples fold (T479, closed by
 * default; "How it adds up" before), the quiet steelhead
 * line and "See every regulation line ›". tokens.md §5 GroupHead … HowItAddsUp. No logic.
 */
import { Fragment, useState } from "react";
import { Image, View } from "react-native";
import { Text } from "../Text";
import { OPEN, WORDS, type FishPicVM, type GroupVM, type KindVM, type Line, type NotKeptVM, type SizeVM, type TierVM, type TreeNodeVM } from "@app/core";
import { TYPE } from "../type";
import { GUTTER, type Palette } from "../theme";
import { LineText, TermText, type KeepActions } from "./LineText";
import { RegsPress } from "./RegsPress";
import type { FishImages } from "./types";
import { Icon } from "../icons";
import { notKeptTone } from "@app/core";
import { toneColour } from "../tone";



/**
 * "How to tell hatchery ›" (T479) under an origin line: the hatch sheet. (T40) A press of its own, not a Text with onPress: it stands in a
 * row beside the Rule book link, 32 tall (its `minHeight`) by its words (about 80 wide) — grown to 44 to the touch.
 */
function HowTell({ palette, actions, top = 0 }: { palette: Palette; actions: KeepActions; top?: number }) {
  return (
    <RegsPress accessibilityRole="link" onPress={() => actions.onSheet(OPEN.hatch)} box={{ w: 44, h: 32 }}
               style={{ minHeight: 32, paddingTop: top }}>
      <Text style={[TYPE.metaBold, { color: palette.accent }]}>{WORDS.HOW_TELL}</Text>
    </RegsPress>
  );
}

export function Pictures({ pics, palette, actions, images }: { pics: readonly FishPicVM[]; palette: Palette; actions: KeepActions; images?: FishImages }) {
  const shown = pics.filter((p) => !p.sil);
  if (!shown.length) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8, marginTop: 4 }}>
      {shown.map((p) => {
        const src = images?.[p.code]?.[0]?.thumb;
        return (
          <RegsPress copies key={p.code} testID={`pic:${p.code}`} accessibilityRole="button" accessibilityLabel={WORDS.LOOKS_LIKE(p.name)} box={{ w: 80, h: 44 }}
                     onPress={() => !p.sil && actions.onSheet(p.open)} style={{ minWidth: 80, maxWidth: 132, paddingVertical: 4, minHeight: 44 }}>
            {src ? <Image source={src} style={{ width: 80, height: 40 }} resizeMode="contain" accessibilityIgnoresInvertColors />
              : <View style={{ width: 80, height: 40, backgroundColor: palette.line2 }} />}
            {/* (T40) never clamped: at 2× text "Coastal cutthroat trout ›" takes three lines of the 132 px column, and a
                two-line clamp cut its name (at 1× every caption fits two) */}
            {!p.sil && <Text style={[TYPE.metaSemi, { lineHeight: 14.98, color: palette.accent, marginTop: 2 }]}>{p.caption}</Text>}
          </RegsPress>
        );
      })}
    </View>
  );
}

function Kind({ k, first, inBand, palette, actions, images }: { k: KindVM; first: boolean; inBand: boolean; palette: Palette; actions: KeepActions; images?: FishImages }) {
  const meta = !!(k.size || k.qualifiers);
  return (
    <View testID="krow" style={[{ paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: inBand ? palette.line2 : palette.line },
      // a folded kind's size rule hangs from the tier line it limits: take back the header's bottom pad and ours
      k.folded && k.size?.rule && first ? { paddingTop: 0, marginTop: -6 } : null]}>
      {k.says && <LineText line={k.says} testID={k.zero ? "st:zero" : undefined} style={TYPE.regsBodySemi} color={k.zero ? palette.restricted : palette.ink} palette={palette} actions={actions}
                           linkStyle={TYPE.regsBodySemi} inlineBig />}
      {meta && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", rowGap: 4, columnGap: 8, marginTop: k.size?.rule ? 2 : 4 }}>
          {/* (T480, owner 2026-11-07: "commit to a single style") EVERY size is one chip — the size words — with what happens
              outside it as plain words beside it ("60 cm (24 in) or longer" · "release any shorter"); a slot's "release any"
              leads it; the steelhead's definition leads with its words ("Counts as a steelhead:") and keeps its ⓘ */}
          {k.qualifiers && <Text style={[TYPE.metaSemi, { color: palette.sub }]}>{k.qualifiers}</Text>}
          {k.size && <SizeChip size={k.size} palette={palette} actions={actions} />}
        </View>
      )}
      <Pictures pics={k.pictures} palette={palette} actions={actions} images={images} />
      {k.also.map((a, i) => <Text key={i} testID="chip:also" style={[TYPE.metaBold, { lineHeight: 16.85, color: palette.ink, backgroundColor: palette.tint, paddingVertical: 3, paddingHorizontal: 8, marginTop: 4, alignSelf: "flex-start" }]}>{a}</Text>)}
      {k.duty && <View style={{ marginTop: 8 }}><LineText line={k.duty} style={TYPE.duty} color={palette.ink} palette={palette} actions={actions} linkStyle={TYPE.metaBold} /></View>}
      {k.presence && <View style={{ marginTop: 4 }}><LineText line={k.presence} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} /></View>}
    </View>
  );
}

/** (T480) a kind's size in the one style: [lead] chip [then] (+ the definition's ⓘ); one wrapping row */
function SizeChip({ size, palette, actions }: { size: SizeVM; palette: Palette; actions: KeepActions }) {
  return (
    <View testID={size.def ? "size-def" : "size"}
          style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", rowGap: 4, columnGap: 6, flexShrink: 1, maxWidth: "100%" }}>
      {size.lead && <Text style={[TYPE.metaSemi, { color: palette.ink }]}>{size.lead}</Text>}
      <Text testID="chip:size" style={[TYPE.regsChip, { color: palette.ink, backgroundColor: palette.tint, paddingVertical: 3, paddingHorizontal: 8, flexShrink: 1 }]}>{size.chip}</Text>
      {size.then && <Text testID="size-then" style={[TYPE.metaSemi, { color: palette.ink }]}>{size.then}</Text>}
      {size.def && <LineText line={DEF_TERM} style={TYPE.metaSemi} color={palette.ink} palette={palette} actions={actions} />}
    </View>
  );
}
const DEF_TERM: Line = [{ t: "term", ids: ["steelhead"] }];

/** the size box: its bold left rail, and its gap to the screen edge */
const RAIL = 5, BOX_INSET = 6;

function Tier({ t, palette, actions, images }: { t: TierVM; palette: Palette; actions: KeepActions; images?: FishImages }) {
  const small = t.tier === "size" || t.tier === "count";
  const body = (
    <>
      <View testID="khead">
      {t.kicker && <Text testID="kicker:tier" style={[TYPE.kicker, { color: palette.sub, paddingTop: 8 }]}>{t.kicker}</Text>}
      {t.exception && <Exception says={t.exception} palette={palette} top={t.kicker ? 2 : 12} />}
      {t.line.length > 0 && (
        <View style={{ paddingTop: t.kicker || t.exception ? 2 : small ? (t.tier === "size" ? 12 : 8) : 16, paddingBottom: 8 }}>
          <LineText line={t.line} testID={t.tier === "size" ? "tier:size" : undefined} style={small ? TYPE.tierSmall : TYPE.tier} color={t.tier === "size" ? palette.rule : palette.ink} palette={palette} actions={actions} />
        </View>
      )}
      {t.relation && <Text style={[TYPE.meta, { lineHeight: 16.85, color: palette.sub, marginTop: 4 }]}>{t.relation}</Text>}
      {t.sub && <Text style={[TYPE.meta, { lineHeight: 16.85, color: palette.sub, marginTop: 4 }]}>{t.sub}</Text>}
      {t.origin && (
        <View style={{ paddingTop: 8, paddingBottom: 4 }}>
          <LineText line={t.origin.says} style={TYPE.metaSemi} color={palette.ink} palette={palette} actions={actions} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 6 }}>
            {t.origin.howtell && <HowTell palette={palette} actions={actions} />}
            {t.origin.book.length > 0 && <LineText line={t.origin.book} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} />}
          </View>
        </View>
      )}
      </View>
      <Nodes nodes={t.children} inBand={t.band} palette={palette} actions={actions} images={images} />
    </>
  );
  // the size section is one box: a bold rail on the left, a faint line round the rest — header + every kind under it
  return t.band
    ? <View testID="size-box" style={{ marginHorizontal: -(GUTTER - BOX_INSET), paddingLeft: GUTTER - BOX_INSET - RAIL, paddingRight: GUTTER - BOX_INSET - 1, paddingBottom: 8, marginTop: 8, borderWidth: 1, borderColor: palette.line2, borderLeftWidth: RAIL, borderLeftColor: palette.rule }}>{body}</View>
    : <View>{body}</View>;
}

function Nodes({ nodes, inBand, palette, actions, images }: { nodes: readonly TreeNodeVM[]; inBand: boolean; palette: Palette; actions: KeepActions; images?: FishImages }) {
  return (
    <>
      {nodes.map((n, i) => {
        if (n.t === "tier") return <Tier key={i} t={n} palette={palette} actions={actions} images={images} />;
        return n.t === "kind" ? <Kind key={i} k={n} first={i === 0 || nodes[i - 1]!.t === "tier"} inBand={inBand} palette={palette} actions={actions} images={images} />
          : <Release key={i} names={n.names} pictures={n.pictures} palette={palette} actions={actions} images={images} />;
      })}
    </>
  );
}

/** A release row in the tree (prototype `.krow.krel28`) — a row of its tier sections, like a kind row. */
function Release({ names, pictures, palette, actions, images }: { names: string; pictures: readonly FishPicVM[]; palette: Palette; actions: KeepActions; images?: FishImages }) {
  return (
    <View testID="krow" style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: palette.line }}>
      <Text style={[TYPE.regsBodySemi, { color: palette.ink }]}>{names}</Text>
      <Pictures pics={pictures} palette={palette} actions={actions} images={images} />
    </View>
  );
}

function NotKept({ x, palette, actions, images }: { x: NotKeptVM; palette: Palette; actions: KeepActions; images?: FishImages }) {
  const tone = toneColour(palette, notKeptTone(x.status));
  return (
    <View testID="krow" style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: palette.line, flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}>
        {/* (T475 ask 2) "Steelhead: closed, no catch and release" — its ⓘ says what an accidental hook means */}
        <Text testID={`st:${x.status}`} style={[TYPE.regsBodyBold, { lineHeight: 19.5, color: tone }]}>{x.says}{x.term
          ? <>{" "}<TermText ids={[x.term]} palette={palette} actions={actions} /></> : null}</Text>
        <View style={{ marginTop: 2 }}><LineText line={x.whose} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} /></View>
        {x.presence && <View style={{ marginTop: 3 }}><LineText line={x.presence} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} /></View>}
        <Pictures pics={x.pictures} palette={palette} actions={actions} images={images} />
      </View>
      {x.mark && <Text testID="st:closed" style={[TYPE.answer, { color: palette.closed }]}>{x.mark}</Text>}
    </View>
  );
}

/** (T479) "This water’s own limit" over a water's own line whose number is above the region's (the stored flag). */
function Exception({ says, palette, top }: { says: string; palette: Palette; top: number }) {
  return <Text testID="kicker:exception" style={[TYPE.kicker, { color: palette.ink, paddingTop: top }]}>{says}</Text>;
}

/**
 * (T479, owner 2026-11-07) "Examples of how to interpret regulations" ("How it adds up" before): a fold, closed by
 * default, like the Methods tab's Reference fold — the summary row (kicker + chevron), open: the elsewhere sentence and
 * every worked line. The fold's state is local (it changes no answer).
 */
function Worked({ w, palette }: { w: NonNullable<GroupVM["worked"]>; palette: Palette }) {
  const [open, setOpen] = useState(false);
  return (
    <View testID="worked-fold" style={{ marginTop: 16, borderTopWidth: 1.5, borderTopColor: palette.ink }}>
      <RegsPress testID="worked-summary" accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} box={{ w: 44, h: 44 }}
                 style={{ minHeight: 44, flexDirection: "row", alignItems: "center", columnGap: 8, paddingVertical: 6 }}>
        <Text testID="kicker:worked" style={[TYPE.kicker, { flex: 1, color: palette.sub }]}>{w.label}</Text>
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </RegsPress>
      {open && (
        <View testID="worked-body">
          {w.says && <Text style={[TYPE.meta, { color: palette.sub, marginTop: 2, marginBottom: 4 }]}>{w.says}</Text>}
          {w.lines.map((l, i) => (
            <View key={i} style={{ paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: palette.line }}>
              {l.at === "here"
                ? <Text style={[TYPE.meta, { color: palette.sub }]}>{`${l.q} `}<Text style={{ fontFamily: TYPE.metaBold.fontFamily, color: palette.ink }}>{l.a}</Text></Text>
                : <Fragment>
                    <Text style={[TYPE.metaSemi, { lineHeight: 17.72, color: palette.ink }]}>{l.q}</Text>
                    <Text style={[TYPE.meta, { color: palette.sub }]}>{l.a}</Text>
                  </Fragment>}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function GroupCard({ g, palette, actions, images, titled = true, ruled = true, more = true }: { g: GroupVM; palette: Palette; actions: KeepActions; images?: FishImages;
  /** (T883) false: no "See every regulation line ›" (a fish sheet draws it after its "How this was decided") */
  more?: boolean;
  /** (T37) false: the head draws no title line (in an other-fish sheet, whose title says it — SheetBlock group.titled) */
  titled?: boolean;
  /** (T868) false: the card opens its sheet, right under the sheet's title rule — no heavy rule of its own over the head
   *  (two rules a line apart once the head row of pictures left) */
  ruled?: boolean }) {
  const h = g.head;
  // (T883) a fish sheet's answer-only card (other.ts answerOnly) has no head left to draw: no empty tinted band
  const head = titled || !!h.exception || !!h.lead || h.words.length > 0 || !!h.whyHere || !!h.shareOf || !!h.multi;
  return (
    <View testID="keep-group" style={{ paddingHorizontal: GUTTER, paddingBottom: 12, marginTop: ruled ? 12 : 0 }}>
      {head && <View style={{ marginHorizontal: -GUTTER, paddingHorizontal: GUTTER, paddingVertical: 8, borderTopWidth: ruled ? 1.5 : 0, borderTopColor: palette.ink, backgroundColor: palette.card }}>
        {titled && (
          <Text accessibilityRole="header" style={[TYPE.lead, { color: palette.ink }]}>
            {g.title}{g.scope ? <Text testID="kicker:scope" style={[TYPE.kicker, { color: palette.sub }]}>{`  ${g.scope}`}</Text> : null}
          </Text>)}
        {h.exception && <Exception says={h.exception} palette={palette} top={2} />}
        {h.lead && <LineText line={h.lead} style={{ ...TYPE.metaBold, lineHeight: 19.97 }} num={TYPE.numeralMid} color={palette.ink} palette={palette} actions={actions} />}
        {h.ofTotal
          ? <Text style={[TYPE.metaSemi, { color: palette.sub, marginTop: 1 }]}>{`${WORDS.OF_THE} `}<LineText line={h.words} style={TYPE.metaSemi} num={TYPE.metaBold} numColor={palette.ink} color={palette.sub} palette={palette} actions={actions} /></Text>
          : <LineText line={h.words} style={{ ...TYPE.metaBold, lineHeight: 19.97 }} num={TYPE.numeralMid} color={palette.ink} palette={palette} actions={actions} />}
        {h.whyHere && <Text style={[TYPE.metaSemi, { lineHeight: 16.85, color: palette.sub, marginTop: 2 }]}>{h.whyHere}</Text>}
        {h.shareOf && <LineText line={h.shareOf} style={TYPE.metaSemi} num={TYPE.metaBold} numColor={palette.ink} color={palette.sub} palette={palette} actions={actions} />}
        {/* (T481) under the region's total, where it is first shown: how it holds across waters (the row's multi: sheet) */}
        {h.multi && <View testID="multi-link" style={{ minHeight: 32, justifyContent: "center", marginTop: 2 }}><LineText line={h.multi} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} /></View>}
      </View>}
      {g.origin && (
        <View style={{ paddingTop: 8, paddingBottom: 4 }}>
          {(g.origin.tag || g.origin.says.length > 0) && (
            <Text style={[TYPE.metaSemi, { color: palette.ink }]}>
              {g.origin.tag ? <Text style={{ fontFamily: TYPE.metaHeavy.fontFamily }}>{`${g.origin.tag} `}</Text> : null}
              <LineText line={g.origin.says} style={TYPE.metaSemi} color={palette.ink} palette={palette} actions={actions} />
            </Text>
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 6, alignItems: "center" }}>
            {g.origin.howtell && <HowTell palette={palette} actions={actions} top={8} />}
            {g.origin.book.length > 0 && <View style={{ minHeight: 32, paddingTop: 8 }}><LineText line={g.origin.book} style={TYPE.metaBold} color={palette.accent} palette={palette} actions={actions} /></View>}
          </View>
        </View>
      )}
      {g.year && (
        // prototype UR5 `.gyear`: the label on its own line, then the year window in the data's words
        <View testID="keep-group-year" style={{ marginTop: 4, marginBottom: 8 }}>
          <Text testID="kicker:year" style={[TYPE.kicker, { color: palette.sub }]}>{g.year.label}</Text>
          <Text style={[TYPE.metaSemi, { color: palette.ink }]}>{g.year.says}</Text>
        </View>
      )}
      {g.tree && <Nodes nodes={g.tree} inBand={false} palette={palette} actions={actions} images={images} />}
      {g.notKept.map((x, i) => <NotKept key={i} x={x} palette={palette} actions={actions} images={images} />)}
      {g.worked && <Worked w={g.worked} palette={palette} />}
      {more && (
        <RegsPress accessibilityRole="link" onPress={() => actions.onSheet(g.more.open)} box={{ w: 44, h: 44 }} style={{ minHeight: 44, justifyContent: "center", marginTop: 8 }}>
          <Text style={[TYPE.regsBodyBold, { color: palette.accent }]}>{g.more.text}</Text>
        </RegsPress>
      )}
    </View>
  );
}
