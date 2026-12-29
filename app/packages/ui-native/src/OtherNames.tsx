/**
 * (T1923, owner 2026-12-24, q-words-102 pick B: "I like the also called but ideally in same line? Unless we can avoid making
 * header any bigger") "ALSO CALLED JONES LAKE" beside a water's name, and the list a tap opens: each name, where it is
 * written, and B.C.'s lake survey and depth chart where they print it.
 *
 * The header never grows for it: the words sit beside the name, or under it in the height the row holds anyway; where neither
 * has room (a long name, a place line under the name) only the arrow is drawn, and nothing where even that has no room (core
 * `alsoLook`, from the drawn sizes). A platform that reports no sizes keeps the words.
 */
import { useContext, useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, type LayoutRectangle, View } from "react-native";
import { ALSO_LAYOUT, alsoLook, otherNameFrom, OTHER_NAMES_WORDS, type OtherName } from "@app/core";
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

/** One of B.C.'s files that print the name. */
function FileLink({ url, words, name, testID, palette }: { url: string; words: string; name: string; testID: string; palette: Palette }) {
  return (
    <Pressable testID={testID} {...hitProps({ w: 120, h: 44 })} onPress={() => void openLink(url)}
               accessibilityRole="link" accessibilityLabel={`${words}, ${name}`}
               style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s1, alignSelf: "flex-start" }}>
      <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{words}</Text>
      <Chevron kind="external" colour={palette.accent} size={16} />
    </Pressable>
  );
}

function NamesList({ names, palette }: { names: readonly OtherName[]; palette: Palette }) {
  return (
    <View testID="other-names">
      {names.map((n, i) => (
        <View key={n.name}>
          {i > 0 && <Divider palette={palette} />}
          <View style={{ paddingVertical: SPACE.s2 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{n.name}</Text>
            <Text style={{ ...TYPE.meta, color: palette.sub }}>{otherNameFrom(n.sources)}</Text>
            {n.survey !== null && <FileLink testID="other-name-survey" url={n.survey} words={OTHER_NAMES_WORDS.openSurvey} name={n.name} palette={palette} />}
            {n.chart !== null && <FileLink testID="other-name-chart" url={n.chart} words={OTHER_NAMES_WORDS.openChart} name={n.name} palette={palette} />}
          </View>
        </View>
      ))}
    </View>
  );
}

interface NameRow {
  water: string; palette: Palette; room: number; nameLine: number; linesUnder: boolean; children: React.ReactNode;
  /** The width the row may take, where it is only as wide as its words (the chip on the Facts map); null: not
   *  measured yet; absent: the row's own. */
  width?: number | null;
  /** (T2144) The name gives way (one line, cut): the arrow is always drawn, never "none". */
  cuts?: boolean;
}

/**
 * The water's name (`children`) with its other names' press beside it; the name alone where it has none. `room`: the height
 * the name row holds anyway; `nameLine`: one line of the name at this text size; `linesUnder`: the row says another line
 * under the name (its place, or which water of a shared name it is).
 */
export function WithOtherNames(p: NameRow) {
  const names = useContext(OtherNamesContext);
  const first = names[0];
  if (!first) return <>{p.children}</>;
  // another water, name or text size starts again: its sizes are not the last one's, and its list is not open
  return <Named key={[p.water, first.name, p.nameLine].join("|")} {...p} names={names} first={first} />;
}

function Named({ water, palette, room, nameLine, linesUnder, children, names, first, width, cuts = false }: NameRow & { names: readonly OtherName[]; first: OtherName }) {
  const [open, setOpen] = useState(false);
  // the sizes as drawn WITH the words, for one width; which look fits is asked at every render, because the line under the
  // name may arrive after them
  const [drawn, setDrawn] = useState<{ width: number; nameWidth: number; nameHeight: number; alsoWidth: number; alsoHeight: number } | null>(null);
  const seen = useRef<{ row?: LayoutRectangle; name?: LayoutRectangle; also?: LayoutRectangle }>({});
  const fits = drawn === null ? "words" : alsoLook({ ...drawn, nameLine, room, linesUnder });
  const look = cuts && fits === "none" ? "arrow" : fits;
  const words = look === "words";
  const measured = (part: "row" | "name" | "also") => (e: LayoutChangeEvent) => {
    seen.current[part] = e.nativeEvent.layout;
    const { row } = seen.current;
    if (!row) return;
    // no words drawn: only another width is news, and it draws them again to measure
    if (!words) { if (width === undefined && drawn && Math.abs(row.width - drawn.width) > 0.5) setDrawn(null); return; }
    take();
  };
  const take = () => {
    const { row, name, also } = seen.current;
    if (!row || !name || !also || width === null) return;
    setDrawn({ width: width ?? row.width, nameWidth: name.width, nameHeight: name.height, alsoWidth: also.width, alsoHeight: also.height });
  };
  // another width to take: asked again with the sizes at hand; only a name that stood on more lines is drawn with the words again, to measure
  useEffect(() => {
    if (width === undefined || width === null) return;
    if (words) take();
    else setDrawn((d) => (d && d.nameHeight <= nameLine * 1.5 ? { ...d, width } : null));
  }, [width]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <View onLayout={measured("row")} style={{ flexDirection: "row", flexWrap: words ? "wrap" : "nowrap", alignItems: "center",
                                                columnGap: words ? ALSO_LAYOUT.gap : SPACE.s1 }}>
        <View onLayout={measured("name")} style={{ flexShrink: 1 }}>{children}</View>
        {look !== "none" && (
          <Pressable testID="other-names-open" onLayout={measured("also")} {...hitProps({ w: words ? 120 : 24, h: 24 })} onPress={() => setOpen(true)}
                     accessibilityRole="button" accessibilityLabel={OTHER_NAMES_WORDS.spoken(first.name)}
                     style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACE.s1, minHeight: 24, minWidth: 24,
                              marginVertical: -SPACE.s1 }}>
            {words && <Text style={{ ...TYPE.metaSemi, color: palette.accent }}>{OTHER_NAMES_WORDS.also(first.name)}</Text>}
            <Chevron kind="fold" open={open} colour={palette.accent} size={16} />
          </Pressable>
        )}
      </View>
      <Sheet open={open} onClose={() => setOpen(false)} title={OTHER_NAMES_WORDS.title(water)} palette={palette} scroll dialog>
        <NamesList names={names} palette={palette} />
      </Sheet>
    </>
  );
}
