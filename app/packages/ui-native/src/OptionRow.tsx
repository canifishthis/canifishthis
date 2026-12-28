/**
 * A row of choices that carry their own colours.
 *
 * The swatches are the point. "Stocked" is a word that means
 * nothing until you see the ramp, and a reader deciding what to put on a map is deciding
 * what the map will LOOK like — so the control shows it before they commit.
 */
import type { ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { LABEL_SCALE, TYPE, labelMinWidth } from "./type";
import { Badge, BadgeRow, fitBadgeWidth } from "./Badge";
import { SPACE, type Palette } from "./theme";
import { radioKeyProps } from "./radioKeys";
import { hitProps } from "./regs/hit";

/** room round the tag inside a card: its 1.5 border each side and a little air */
const TAG_ROOM = 3 + 4;

/** The width of the longest word of `text` at the label text size (lower case runs about 0.6 em); card side room included. */
function wordFloor(text: string | undefined, t: { fontSize: number; letterSpacing?: number }, fontScale: number): number {
  if (!text) return 0;
  const scale = Math.min(Math.max(fontScale || 1, 1), LABEL_SCALE);
  const word = text.split(/\s+/).reduce((a, w) => (w.length > a.length ? w : a), "");
  return labelMinWidth(word, t, scale, 2 * 4 + 3, 0.6);
}

export interface Option {
  k: string;
  t: string;
  /** Three colours, drawn as stacked lines or a row of squares; absent: none (a choice with a picture, or words alone). */
  swatch?: readonly [string, string, string];
  /** (T1411) a picture of what the choice gives, full width over its words (the save window's Standard / Close-up: a live
   *  map, `corridors/native/LivePicture.tsx`); its own 5:3 box. */
  picture?: ReactNode;
  /** Greyed and not pressable; said to a screen reader (`aria-disabled`, AGENTS 34). The row says why beside it. */
  disabled?: boolean;
  /** A small line under the label ("Drawn · works offline"). */
  note?: string;
  /** An upper-case state in the tile ("No data yet", "Coming soon", "Showing") — drawn at full strength even greyed. */
  tag?: string;
  /** (T1411) pressed, it opens a page instead of being chosen (the Layers sheet's Corridors row): a button, never checked. */
  opens?: true;
}

export function OptionRow({ palette, options, value, onChange, shape, label }: {
  palette: Palette; options: readonly Option[]; value: string;
  onChange: (k: string) => void; shape: "line" | "square"; label: string;
}) {
  const { fontScale } = useWindowDimensions();
  return (
    // (T1480) a card that cannot hold its tag's longest word does not shrink further: the row wraps, the card grows to a
    // whole row, so a tag never leaves its card at any phone width or text size
    <View accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => {
        const on = o.k === value;
        const off = o.disabled === true;
        // the card's floor: its longest unbreakable word, tag included, at the reader's text size (no word is cut)
        const minW = Math.max(o.tag ? fitBadgeWidth(o.tag, fontScale, TAG_ROOM) : 0,
                              wordFloor(o.note, TYPE.caption, fontScale), wordFloor(o.t, TYPE.micro, fontScale));
        return (
          <Pressable {...hitProps({ w: 60, h: 51 })} key={o.k} onPress={off ? undefined : () => onChange(o.k)} disabled={off}
                     accessibilityRole={o.opens ? "button" : "radio"} aria-checked={o.opens ? undefined : on}
                     aria-disabled={off} accessibilityLabel={o.t}
                     testID={`option-${o.k}`}
                     style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: Math.max(minW, 0), alignItems: "center", gap: 7, borderRadius: palette.r.box,
                              // greyed as the app's other disabled controls are (Button: 0.4)
                              opacity: off && !o.tag ? 0.4 : 1,
                              paddingTop: 11, paddingBottom: 9,
                              // 1.5 in ink: a choice you have NOT made still has to look
                              // like a choice. In `line2` these read as empty space with a
                              // word in it.
                              borderWidth: 1.5,
                              borderColor: on ? palette.accent : off ? palette.line2 : palette.ink,
                              // chosen but unavailable (satellite offline): the choice is kept, drawn as a dashed frame
                              borderStyle: on && off ? "dashed" : "solid",
                              backgroundColor: on ? palette.tint : "transparent" }}>
            {o.picture && (
              // its box's width, less a margin each side: never the file's own width (a 480 px picture spilled out)
              <View style={{ alignSelf: "stretch", paddingHorizontal: SPACE.s2, opacity: off ? 0.45 : 1 }}>{o.picture}</View>
            )}
            {!o.swatch ? null : shape === "line" ? (
              <View style={{ width: 26, gap: 3, opacity: off ? 0.45 : 1 }}>
                {o.swatch.map((c, i) => (
                  <View key={i} style={{ height: 3, backgroundColor: c }} />
                ))}
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 3, opacity: off ? 0.45 : 1 }}>
                {o.swatch.map((c, i) => (
                  <View key={i} style={{ width: 7, height: 7, backgroundColor: c }} />
                ))}
              </View>
            )}
            <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.micro, fontWeight: "600", opacity: off ? 0.55 : 1,
                           color: on ? palette.ink : palette.sub }}>{o.t}</Text>
            {o.note && (
              <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.caption, lineHeight: 15, color: palette.sub, textAlign: "center",
                             paddingHorizontal: 4, opacity: off ? 0.55 : 1 }}>{o.note}</Text>
            )}
            {o.tag && (
              <BadgeRow><Badge palette={palette} look={on ? "strong" : "quiet"} label={o.tag} fit /></BadgeRow>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
