/**
 * (T1923, owner 2026-12-24, q-words-102 pick B: "I like the also called but ideally in same line? Unless we can avoid making
 * header any bigger") "ALSO CALLED JONES LAKE" beside a water's name, and the list a tap opens: each name, where it is
 * written, and B.C.'s depth chart where one carries it.
 *
 * The header never grows for it: the words sit beside the name, or under it in the height the row holds anyway; where neither
 * has room (a long name, a place line under the name) only the arrow is drawn (core `alsoFits`, from the drawn sizes). A
 * platform that reports no sizes keeps the words.
 */
import { useContext, useRef, useState } from "react";
import { type LayoutChangeEvent, type LayoutRectangle, View } from "react-native";
import { alsoFits, otherNameFrom, OTHER_NAMES_WORDS, type OtherName } from "@app/core";
import { Chevron } from "./Chevron";
import { Divider } from "./Divider";
import { openLink } from "./openLink";
import { OtherNamesContext } from "./otherNamesContext";
import { Pressable } from "./Pressable";
import { hitProps } from "./regs/hit";
import { Sheet } from "./Sheet";
import { Text } from "./Text";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

function NamesList({ names, palette }: { names: readonly OtherName[]; palette: Palette }) {
  return (
    <View testID="other-names">
      {names.map((n, i) => (
        <View key={n.name}>
          {i > 0 && <Divider palette={palette} />}
          <View style={{ paddingVertical: SPACE.s2 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{n.name}</Text>
            <Text style={{ ...TYPE.meta, color: palette.sub }}>{otherNameFrom(n.sources)}</Text>
            {n.chart !== null && (
              <Pressable testID="other-name-chart" {...hitProps({ w: 120, h: 44 })} onPress={() => void openLink(n.chart!)}
                         accessibilityRole="link" accessibilityLabel={`${OTHER_NAMES_WORDS.openChart}, ${n.name}`}
                         style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" }}>
                <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{OTHER_NAMES_WORDS.openChart}</Text>
                <Chevron kind="external" colour={palette.accent} size={16} />
              </Pressable>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * The water's name (`children`) with its other names' press beside it; the name alone where it has none. `room`: the height
 * the name row holds anyway; `nameLine`: one line of the name at this text size; `linesUnder`: the row says another line
 * under the name (its place, or which water of a shared name it is).
 */
export function WithOtherNames({ water, palette, room, nameLine, linesUnder, children }: {
  water: string; palette: Palette; room: number; nameLine: number; linesUnder: boolean; children: React.ReactNode;
}) {
  const names = useContext(OtherNamesContext);
  const [open, setOpen] = useState(false);
  // the sizes as drawn WITH the words, for one width, name and text size; whether they fit is asked at every render, because
  // the line under the name may arrive after them
  const [drawn, setDrawn] = useState<{ key: string; width: number; nameHeight: number; alsoTop: number; rowHeight: number } | null>(null);
  const seen = useRef<{ row?: LayoutRectangle; name?: LayoutRectangle; also?: LayoutRectangle }>({});
  const first = names[0];
  if (!first || !water) return <>{children}</>;
  const key = [water, first.name, nameLine].join("|");
  const words = drawn === null || drawn.key !== key || alsoFits({ ...drawn, nameLine, room, linesUnder });
  const measured = (part: "row" | "name" | "also") => (e: LayoutChangeEvent) => {
    seen.current[part] = e.nativeEvent.layout;
    const { row, name, also } = seen.current;
    if (!row || !name || !also) return;
    // the arrow alone: only another width is news, and it draws the words again to measure them
    if (!words) { if (Math.abs(row.width - drawn.width) > 0.5) setDrawn(null); return; }
    setDrawn({ key, width: row.width, nameHeight: name.height, alsoTop: also.y, rowHeight: row.height });
  };
  return (
    <>
      <View onLayout={measured("row")} style={{ flexDirection: "row", flexWrap: words ? "wrap" : "nowrap", alignItems: "center", columnGap: words ? 10 : 4 }}>
        <View onLayout={measured("name")} style={{ flexShrink: 1 }}>{children}</View>
        <Pressable testID="other-names-open" onLayout={measured("also")} {...hitProps({ w: words ? 120 : 24, h: 24 })} onPress={() => setOpen(true)}
                   accessibilityRole="button" accessibilityLabel={OTHER_NAMES_WORDS.spoken(first.name)}
                   style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, minHeight: 24, minWidth: 24, marginVertical: -SPACE.s1 }}>
          {words && <Text style={{ ...TYPE.metaSemi, color: palette.accent }}>{OTHER_NAMES_WORDS.also(first.name)}</Text>}
          <Chevron kind="fold" open={open} colour={palette.accent} size={16} />
        </Pressable>
      </View>
      <Sheet open={open} onClose={() => setOpen(false)} title={OTHER_NAMES_WORDS.title(water)} palette={palette} scroll dialog>
        <NamesList names={names} palette={palette} />
      </Sheet>
    </>
  );
}
