/** The spot screen's small parts: a block with its heading, a header link, and when a value was observed. */
import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { observedLine } from "@app/data/spots";
import { TYPE } from "../type";
import { SectionHead } from "../SectionHead";
import type { Palette } from "../theme";
import { IconText, type IconName } from "../icons";
import { hitProps } from "../regs/hit";

/** When a value was observed, and whether it was filled in after the fact. */
export function Meta({ palette, at, backfilled, station, names }: {
  palette: Palette; at: string | null; backfilled?: boolean; station?: string | null;
  /** (T819 item 7) the release's station names: the station is named, its code after it */
  names?: ReadonlyMap<string, string>;
}) {
  return (
    <Text testID="spot-observed" style={{ ...TYPE.caption, color: palette.faint }}>
      {observedLine(at, backfilled, station, names)}
    </Text>
  );
}

export function Block({ palette, title, children }: {
  palette: Palette; title: string; children: ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <SectionHead palette={palette}>{title}</SectionHead>
      {children}
    </View>
  );
}

/**
 * (T284) One of the spot page's three headed blocks — That day, What you added, The next few days. A heading in the
 * screen-title face over a rule, then its parts a section-gap apart; `Block` stays the small-caps sub-heading inside it.
 */
export function Section({ palette, title, testID, children }: {
  palette: Palette; title: string; testID: string; children: ReactNode;
}) {
  return (
    <View testID={testID} style={{ gap: 18 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.screen, color: palette.ink, paddingBottom: 6,
                                                borderBottomWidth: 1.5, borderBottomColor: palette.ink }}>{title}</Text>
      {children}
    </View>
  );
}

export function Link({ palette, label, text, onPress, tone, icon, shrink = false }: {
  palette: Palette; label: string; text: string; onPress: () => void; tone?: string; icon?: IconName;
  /** (T2033) it gives way to the buttons beside it: too long a text is one line that ends in "…" */
  shrink?: boolean;
}) {
  const style = { ...TYPE.micro, fontSize: 13, color: tone ?? palette.accent };
  return (
    // (T819 item 14) a real 44 × 44: the drawn box is at least that wide, so a short word ("Edit", 25 px) is not a
    // 25 px target behind a slop that assumed 60
    <Pressable {...hitProps({ w: 44, h: 44 })} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
               style={{ minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "center", flexShrink: shrink ? 1 : 0 }}>
      {icon ? <IconText name={icon} text={text} style={style} oneLine={shrink} /> : <Text style={style}>{text}</Text>}
    </Pressable>
  );
}
