/**
 * A row's every regulation line (page v36 openRowSources in the prototype's groupedSources): the deciding rules under whose
 * they are — each its title and the book's words, its role and pages, opening the rule's sheet — or, folded under
 * "Overruled (N)", each card as page v36 drew it (the quoted words, whose, the role, ⚑ notes). No logic.
 */
import { useContext, useState } from "react";
import { View } from "react-native";
import { Text } from "../../Text";
import { OPEN, P1_WORDS, WORDS, type SourceRowVM } from "@app/core";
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

/** (0.12.1 proposal T1496 round 2) DFO's words, quoted, and the row's link: what a summary opens to */
function P1Quote({ r, palette, actions, link = true }: { r: SourceRowVM; palette: Palette; actions: KeepActions; link?: boolean }) {
  return (
    <View style={{ paddingBottom: SPACE.s2 }}>
      <Text style={[TYPE.small, { color: palette.ink }]}>{WORDS.SHEET_QUOTED(r.quote)}</Text>
      {link && r.book.length > 0 ? <LineText line={r.book} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} /> : null}
    </View>
  );
}

/** (T1496 round 2) a source under its summary line: open ("a"'s place rows) or folded under it (the shared Disclosure) */
function P1Row({ r, palette, actions }: { r: SourceRowVM; palette: Palette; actions: KeepActions }) {
  const [open, setOpen] = useState(!r.folded);
  if (!r.folded) return (
    <View style={{ paddingVertical: SPACE.s2 }} testID="p1496-open">
      <Text style={[TYPE.bodyStrong, { color: palette.ink, marginBottom: SPACE.s1 }]}>{r.sum}</Text>
      <P1Quote r={r} palette={palette} actions={actions} />
    </View>
  );
  return (
    <Disclosure palette={palette} look="strong" title={r.sum!} open={open} onToggle={() => setOpen((o) => !o)} testID="p1496-fold">
      <P1Quote r={r} palette={palette} actions={actions} />
    </Disclosure>
  );
}

/** (T1496 round 2 "c") each source's summary and its link, then every quote behind one fold */
function P1AllFolded({ rows, palette, actions }: { rows: readonly SourceRowVM[]; palette: Palette; actions: KeepActions }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      {rows.map((r, i) => (
        <View key={i} style={{ paddingVertical: SPACE.s1 }}>
          <Text style={[TYPE.bodyStrong, { color: palette.ink }]}>{r.sum ?? r.title ?? r.quote}</Text>
          {r.book.length > 0 ? <LineText line={r.book} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} /> : null}
        </View>
      ))}
      <Disclosure palette={palette} look="strong" title={P1_WORDS.sources.words} open={open} onToggle={() => setOpen((o) => !o)} testID="p1496-fold">
        {rows.map((r, i) => (
          <View key={i}>
            {r.title ? <Text style={[TYPE.metaBold, { color: palette.sub }]}>{r.title}</Text> : null}
            <P1Quote r={r} palette={palette} actions={actions} link={false} />
          </View>
        ))}
      </Disclosure>
    </View>
  );
}

export function SourcesView({ groups, overruled, palette, actions, p1 }: {
  groups: readonly { where: string; rows: readonly SourceRowVM[] }[]; overruled?: boolean; palette: Palette; actions: KeepActions;
  /** (0.12.1 proposal T1496 round 2) the salmon Sources sheet's look while the owner picks */
  p1?: "a" | "b" | "c";
}) {
  if (p1) return (
    <View>
      {groups.map((g, i) => {
        const summed = g.rows.some((r) => r.sum);
        return (
          <View key={i} style={{ marginTop: SPACE.s2 }}>
            {g.where ? <Text testID="kicker:where" style={[TYPE.kicker, { color: palette.sub }]}>{g.where}</Text> : null}
            {!summed ? g.rows.map((r, j) => <Row key={j} r={r} palette={palette} actions={actions} />)
              : p1 === "c" ? <P1AllFolded rows={g.rows} palette={palette} actions={actions} />
              : g.rows.map((r, j) => r.sum ? <P1Row key={j} r={r} palette={palette} actions={actions} /> : <Row key={j} r={r} palette={palette} actions={actions} />)}
          </View>
        );
      })}
    </View>
  );
  if (overruled) return <View>{groups.flatMap((g, gi) => g.rows.map((r, i) => <Card key={`${gi}.${i}`} r={r} where={g.where} palette={palette} actions={actions} />))}</View>;
  return (
    <View>
      {groups.map((g, i) => (
        <View key={i} style={{ marginTop: 8 }}>
          {g.where ? <Text testID="kicker:where" style={[TYPE.kicker, { color: palette.sub }]}>{g.where}</Text> : null}
          {g.rows.map((r, j) => <Row key={j} r={r} palette={palette} actions={actions} />)}
        </View>
      ))}
    </View>
  );
}
