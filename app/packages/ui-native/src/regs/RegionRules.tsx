/**
 * (T309, owner 2026-10-31: "region salmon regs are walls of text") THE REGION RULES of the salmon card, drawn like the
 * game-fish rows: one row per DFO rule — its kind chip, the species it is about (small tags), one line — with DFO's whole
 * wording under a "Full wording" fold when the line is not all of it. Nothing dropped. (T342) No Copy button: the words
 * copy with the phone's own long-press, as every pane's do (`Text.tsx`). No logic and no
 * words of its own: core `salmonCard`'s `regionRules[].rules` and SALMON_WORDS.
 */
import { useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { salmonRuleToggle, salmonRegionHead, type SalmonRuleVM } from "@app/core";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { Badge, BadgeRow } from "../Badge";
import { Chevron } from "../Chevron";
import { RegsPress } from "./RegsPress";

function RuleRow({ r, palette }: { r: SalmonRuleVM; palette: Palette }) {
  const [open, setOpen] = useState(false);
  return (
    <View testID="salmon-rule" style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: palette.line2 }}>
      <BadgeRow>
        <Badge palette={palette} look="strong" label={r.kindLabel} testID="salmon-rule-kind" />
        {r.species.map((s) => <Badge key={s} palette={palette} label={s} />)}
      </BadgeRow>
      <Text selectable testID="salmon-rule-line" style={{ ...TYPE.regsBodySemi, color: palette.ink, marginTop: 4 }}>{r.line}</Text>
      {r.full && open && <Text selectable testID="salmon-rule-full" style={{ ...TYPE.meta, color: palette.sub, marginTop: 4 }}>{r.full}</Text>}
      <View style={{ flexDirection: "row", columnGap: 16 }}>
        {r.full && (
          <RegsPress testID="salmon-rule-fold" accessibilityRole="button" aria-expanded={open} box={{ w: 44, h: 44 }}
                     onPress={() => setOpen(!open)} style={{ minHeight: 44, justifyContent: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s1 }}>
              <Text style={{ ...TYPE.metaSemi, color: palette.accent }}>{salmonRuleToggle(open)}</Text>
              <Chevron kind="fold" open={open} colour={palette.sub} size={16} />
            </View>
          </RegsPress>
        )}
      </View>
    </View>
  );
}

export function RegionRules({ group, palette }: { group: { label: string; rules: readonly SalmonRuleVM[] }; palette: Palette }) {
  return (
    <View testID="salmon-region-rules" style={{ marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: palette.line }}>
      <Text style={{ ...TYPE.kicker, color: palette.sub, marginBottom: 4 }}>{salmonRegionHead(group.label)}</Text>
      {group.rules.map((r) => <RuleRow key={r.id} r={r} palette={palette} />)}
    </View>
  );
}
