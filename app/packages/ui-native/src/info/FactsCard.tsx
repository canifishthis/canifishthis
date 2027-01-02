/** (T2197) THE PARTS OF EVERY FACTS CARD: the white card with its heading, a quiet label over a heavy answer, the rest of a list, and the charts' one colour. */
import type { ReactNode } from "react";
import { View } from "react-native";
import { Chevron } from "../Chevron";
import { Pressable } from "../Pressable";
import { hitProps, MIN_HIT } from "../regs/hit";
import { cardFace, SOFT_PAD, SoftCard } from "../Soft";
import { Text } from "../Text";
import { laid, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

/** the charts' colour, and its pale step for "some" */
export const chartBar = (p: Palette): string => p.depthBands[9] ?? p.accent;
export const chartPale = (p: Palette): string => laid(chartBar(p), p.card, 0.38);

export function FactsCard({ title = null, aside, onPress = null, said, children, palette, testID }: {
  title?: string | null; /** quiet, at the heading's end */ aside?: string | null; /** it opens its own page */ onPress?: (() => void) | null; /** what the whole card says aloud, as a button */ said?: string;
  children: ReactNode; palette: Palette; testID?: string;
}) {
  const inner = (
    <>
      {title && (
        <View style={{ flexDirection: "row", flexWrap: aside ? "wrap" : "nowrap", alignItems: "center", columnGap: SPACE.s2 }}>
          <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink, flexGrow: 1, flexShrink: 1 }}>{title}</Text>
          {aside && <Text style={{ ...TYPE.meta, color: palette.sub }}>{aside}</Text>}
          {onPress && <Chevron kind="next" colour={palette.accent} size={20} />}
        </View>
      )}
      {children}
    </>
  );
  return onPress ? <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={said ?? title ?? ""} onPress={onPress} {...hitProps({ w: 200, h: MIN_HIT })}
                              style={{ ...cardFace(palette), padding: SOFT_PAD, gap: SPACE.s3 }}>{inner}</Pressable>
    : <SoftCard testID={testID} palette={palette}><View style={{ gap: SPACE.s3 }}>{inner}</View></SoftCard>;
}

export function Answer({ label, big, sub = null, palette, testID }: { label: string; big: string; sub?: string | null; palette: Palette; testID?: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 120 }}>
      <Text style={{ ...TYPE.meta, color: palette.sub }}>{label}</Text>
      <Text testID={testID} style={{ ...TYPE.screen, color: palette.ink }}>{big}</Text>
      {sub && <Text style={{ ...TYPE.metaSemi, color: palette.ink }}>{sub}</Text>}
    </View>
  );
}

export function ShowAll({ words, onPress, palette, testID }: { words: string; onPress: () => void; palette: Palette; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={words} onPress={onPress}
               style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", gap: SPACE.s1, borderTopWidth: 1, borderTopColor: palette.line }}>
      <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{words}</Text>
      <Chevron kind="fold" open={false} colour={palette.accent} size={16} />
    </Pressable>
  );
}
