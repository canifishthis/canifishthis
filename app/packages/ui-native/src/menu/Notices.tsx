/**
 * (T1100, owner 2026-12-07: "A: in the page") THE OPEN-SOURCE SOFTWARE AND FONTS the Sources page lists: one row for each
 * package the app ships, its name, its licence and "Licence text ↗", which opens our own copy of the text. Draws core's
 * `noticesVM` (generated from the lockfile) and decides nothing.
 */
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { NOTICE_WORDS, WORDS, type NoticesVM } from "@app/core";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { hitProps } from "../regs/hit";
import { openLink } from "../openLink";
import { SectionHead } from "../SectionHead";

/** (T1203) a long package name breaks wherever it must at a large text size, never runs off the screen */
const BREAK_ANYWHERE = { overflowWrap: "anywhere" } as Record<string, unknown>;

export function NoticesList({ vm, palette }: { vm: NoticesVM; palette: Palette }) {
  return (
    <View testID="sources-notices" style={{ gap: SPACE.s2 }}>
      <SectionHead palette={palette}>{vm.title}</SectionHead>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.intro}</Text>
      <View style={{ borderBottomWidth: 1, borderBottomColor: palette.line }}>
        {vm.rows.map((r) => (
          <View key={r.name} testID={`notice-${r.name}`}
                style={{ paddingVertical: SPACE.s3 - 2, gap: SPACE.s1, borderTopWidth: 1, borderTopColor: palette.line }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink, ...BREAK_ANYWHERE }}>{r.name}</Text>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{`${NOTICE_WORDS.licence}: ${r.licence}`}</Text>
            <Pressable {...hitProps({ w: 120, h: 44 })} onPress={() => { void openLink(r.url); }} accessibilityRole="link"
                       accessibilityLabel={NOTICE_WORDS.textFor(r.name)} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ ...TYPE.small, color: palette.accent }}>{`${NOTICE_WORDS.text} ${WORDS.LINK_OUT}`}</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}
