/**
 * A row's every regulation line (page v36 openRowSources in the prototype's groupedSources): the deciding rules under whose
 * they are — each its title and the book's words, its role and pages, opening the rule's sheet — or, folded under
 * "Overruled (N)", each card as page v36 drew it (the quoted words, whose, the role, ⚑ notes). No logic.
 */
import { useContext, useState } from "react";
import { View } from "react-native";
import { Text } from "../../Text";
import { OPEN, WORDS, type SourceRowVM } from "@app/core";
import { TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { Disclosure } from "../../Disclosure";
import { LineText, TermTitles, termLabel, type KeepActions } from "../LineText";
import { RegsPress } from "../RegsPress";

/** (T40) a quoted rule as a press: at least one body line (21.3) by the column — grown to 44 tall to the touch */
const LINE = { w: 44, h: TYPE.regsBody.lineHeight } as const;

function Row({ r, palette, actions }: { r: SourceRowVM; palette: Palette; actions: KeepActions }) {
  // the prototype's .srow: a titled rule's title bold on its own line, the book's words under it — quoted, small, in sub
  // (`q.sq`); an untitled one is its words alone
  const words = r.title ? (
    <View>
      <Text style={[TYPE.regsBodyBold, { color: palette.ink }]}>{r.title}</Text>
      <Text style={[TYPE.meta, { color: palette.sub, marginTop: 1 }]}>{WORDS.SHEET_QUOTED(r.quote)}</Text>
    </View>
  ) : <Text style={[TYPE.regsBody, { color: palette.ink }]}>{r.quote}</Text>;
  return (
    // (T1036) a rule's row names its rule for tests (`rule-row:<key>`): which rules a sheet lists, not only their pages
    <View style={{ paddingVertical: 6 }} testID={r.key ? `rule-row:${r.key}` : undefined}>
      {r.key ? <RegsPress accessibilityRole="button" accessibilityLabel={r.title ?? r.quote} onPress={() => actions.onSheet(OPEN.rule(r.key!))} box={LINE}>{words}</RegsPress> : words}
      <Text style={[TYPE.meta, { color: palette.sub }]}>
        <Text>{r.role}</Text>
        {r.role && r.book.length > 0 ? <Text>{" "}</Text> : null}
        {r.book.length > 0 ? <LineText line={r.book} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} /> : null}
      </Text>
    </View>
  );
}

function Card({ r, where, palette, actions }: { r: SourceRowVM; where: string; palette: Palette; actions: KeepActions }) {
  const titles = useContext(TermTitles);
  return (
    <View style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: palette.line }}>
      {/* (T40) the tributaries ⓘ on its own line: a press grown to 44 × 44 around the glyph, named for the one word */}
      {r.trib ? <RegsPress accessibilityRole="button" accessibilityLabel={termLabel(["tributaries"], titles)} box={{ w: 16, h: TYPE.metaBold.lineHeight }}
                           onPress={() => actions.onSheet(OPEN.terms(["tributaries"]))} style={{ alignSelf: "flex-start" }}>
                  <Text style={[TYPE.metaBold, { color: palette.accent }]}>{WORDS.TERM_ONE}</Text>
                </RegsPress> : null}
      <RegsPress accessibilityRole="button" accessibilityLabel={r.quote} disabled={!r.key} onPress={() => r.key && actions.onSheet(OPEN.rule(r.key))} box={LINE}>
        <Text style={[TYPE.regsBody, { color: palette.ink }]}>{WORDS.SHEET_QUOTED(r.quote)}</Text>
      </RegsPress>
      {where ? <Text style={[TYPE.meta, { color: palette.sub }]}>{where}</Text> : null}
      <Text style={[TYPE.metaBold, { color: palette.sub }]}>{r.role}</Text>
      {(r.notes ?? []).map((n, i) => <Text key={i} style={[TYPE.meta, { color: palette.ink }]}>{WORDS.SHEET_NOTE + n}</Text>)}
    </View>
  );
}

/**
 * (T1496, owner 2026-12-10 "B: all folded") A DFO SOURCE AS ONE FOLDED ROW: its plain summary line ("Region 2 · Chehalis
 * River: 2 rules for chinook", core's, said outside DFO's words), and inside the fold DFO's words as printed, then the link
 * to its page. Closed at first.
 */
function FoldedRow({ r, palette, actions }: { r: SourceRowVM; palette: Palette; actions: KeepActions }) {
  const [open, setOpen] = useState(!r.folded);
  return (
    <Disclosure palette={palette} look="strong" title={r.sum!} open={open} onToggle={() => setOpen((o) => !o)} testID="source-fold">
      <View style={{ paddingBottom: SPACE.s2 }}>
        <Text style={[TYPE.small, { color: palette.ink }]}>{WORDS.SHEET_QUOTED(r.quote)}</Text>
        {r.book.length > 0 ? <LineText line={r.book} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} /> : null}
      </View>
    </Disclosure>
  );
}

export function SourcesView({ groups, overruled, palette, actions }: {
  groups: readonly { where: string; rows: readonly SourceRowVM[] }[]; overruled?: boolean; palette: Palette; actions: KeepActions;
}) {
  if (overruled) return <View>{groups.flatMap((g, gi) => g.rows.map((r, i) => <Card key={`${gi}.${i}`} r={r} where={g.where} palette={palette} actions={actions} />))}</View>;
  return (
    <View>
      {groups.map((g, i) => (
        <View key={i} style={{ marginTop: 8 }}>
          {g.where ? <Text testID="kicker:where" style={[TYPE.kicker, { color: palette.sub }]}>{g.where}</Text> : null}
          {g.rows.map((r, j) => (r.sum ? <FoldedRow key={j} r={r} palette={palette} actions={actions} /> : <Row key={j} r={r} palette={palette} actions={actions} />))}
        </View>
      ))}
    </View>
  );
}
