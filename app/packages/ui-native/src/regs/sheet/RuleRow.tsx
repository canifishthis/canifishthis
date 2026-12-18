/**
 * One rule in a Sources sheet (prototype `.prule`): its title and who says it, as one button that opens the rule's own
 * sheet, then where it applies and its Rule book pages. No logic: every word is the VM's.
 */
import { View } from "react-native";
import { Text } from "../../Text";
import { WORDS, type Line, type SheetKey } from "@app/core";
import { TYPE } from "../../type";
import type { Palette } from "../../theme";
import { LineText, type KeepActions } from "../LineText";
import { RegsPress } from "../RegsPress";

export function RuleRow({ title, level, applies, book, open, quote, palette, actions }: {
  title: string; level: string; applies: readonly string[]; book: Line; open: SheetKey;
  /** (T1559) the book's exact words, quoted under the title */
  quote?: string; palette: Palette; actions: KeepActions;
}) {
  return (
    <View style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: palette.line }}>
      <RegsPress accessibilityRole="button" accessibilityLabel={level ? `${title} · ${level}` : title} onPress={() => actions.onSheet(open)}
                 // (T1559) a title alone (its level said by the group head) is one text line: the press grows it to 44
                 box={level ? { w: 44, h: 44 } : { w: 44, h: TYPE.regsBodySemi.lineHeight }} style={level ? { minHeight: 44 } : null}>
        <Text style={[TYPE.regsBodySemi, { color: palette.ink }]}>{title}</Text>
        {level ? <Text style={[TYPE.metaBold, { color: palette.sub }]}>{level}</Text> : null}
      </RegsPress>
      {quote ? <Text style={[TYPE.meta, { color: palette.ink }]}>{WORDS.SHEET_QUOTED(quote)}</Text> : null}
      {applies.map((a, i) => <Text key={i} style={[TYPE.meta, { color: palette.sub }]}>{a}</Text>)}
      {book.length > 0 && <LineText line={book} style={TYPE.meta} color={palette.sub} palette={palette} actions={actions} />}
    </View>
  );
}
