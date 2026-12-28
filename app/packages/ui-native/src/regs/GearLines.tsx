/**
 * T34 — the Gear tab's lines (prototype buildGear → `.gmodew` + `ul.glines`): an optional mode line ("Fly fishing only"
 * with its ⓘ and its changes), then Lines · Hooks · Weight on the line — the label left, the values big right
 * (each with its own ⓘ), then the row's changes (full width). (T900) No source line per row: the tab draws ONE under the section (`GearVM.src`). Order fixed by round
 * 20g. No logic: every word, term and key is the GearVM's.
 */
import { View } from "react-native";
import { Text } from "../Text";
import type { GearLineVM, GearVM } from "@app/core";
import { TYPE, type TextStyle } from "../type";
import { SPACE, type Palette } from "../theme";
import { useNarrowWindow } from "../NameValue";
import { ChangesLine } from "./ChangesLine";
import { TermText, type KeepActions } from "./LineText";

/** `.gline` grid: the label column (7.4em of the 15 px body) and its 8 px gap — the source line sits under the values.
 *  (T1975) In a narrow window (a phone's browser at 200 %) the values go under their label, so "barbless" stays whole. */
const LABEL_W = 111, GAP = 8;

function Value({ text, terms, style, palette, actions }: {
  text: string; terms: readonly string[]; style: TextStyle; palette: Palette; actions: Pick<KeepActions, "onSheet">;
}) {
  return (
    <Text style={[style, { color: palette.ink }]}>
      {text}
      {terms.length > 0 && <> <TermText ids={terms} palette={palette} actions={actions} /></>}
    </Text>
  );
}

export function GearLines({ mode, lines, palette, actions }: {
  mode: GearVM["mode"]; lines: readonly GearLineVM[]; palette: Palette; actions: Pick<KeepActions, "onSheet" | "onBook">;
}) {
  const narrow = useNarrowWindow();
  return (
    <View>
      {mode && (
        <View testID="gear-mode" style={{ marginBottom: SPACE.s2 }}>
          <Value text={mode.value} terms={mode.terms} style={TYPE.lead} palette={palette} actions={actions} />
          {mode.changes.map((c, i) => <ChangesLine key={i} change={c} palette={palette} />)}
        </View>
      )}
      {lines.map((l, i) => (
        <View key={l.k} testID={`gear-line-${l.k}`}
              style={{ paddingTop: i ? 7 : 2, paddingBottom: 7, borderTopWidth: i ? 1 : 0, borderTopColor: palette.line }}>
          <View testID="gear-line-row" style={narrow ? { alignItems: "stretch" } : { flexDirection: "row", alignItems: "baseline", columnGap: GAP }}>
            <Text style={[TYPE.metaBold, { color: palette.sub }, narrow ? null : { width: LABEL_W }]}>{l.label}</Text>
            <View style={narrow ? null : { flex: 1 }}>
              {l.values.map((v, j) => <Value key={j} text={v} terms={l.valueTerms[j] ?? []} style={TYPE.value} palette={palette} actions={actions} />)}
            </View>
          </View>
          {l.changes.map((c, j) => <ChangesLine key={j} change={c} palette={palette} />)}
        </View>
      ))}
    </View>
  );
}
