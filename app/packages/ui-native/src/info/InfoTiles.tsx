/**
 * (T1332 stage C, owner's pick "B+A") THE ANSWER TILES of a water's Info card: the old key strip's cell, two a row and
 * wrapping onto more rows (one a row at the largest text size: `tileColumns`), each a plain label, a big answer, a sub line,
 * and the ESTIMATE tag INSIDE the tile when the figure is a model's. (T1401, owner "A: plain names, tight boxes") The boxes
 * are tight (a small pad, no empty space), the tiles of a row share the row's height, and a short last row keeps half width. A tile with no answer is not in the list (core drops it).
 * An OpenStreetMap value carries its † in its words; the caption under the grid says the credit. The words are core's.
 */
import { useNarrowWindow } from "../NameValue";
import { PixelRatio, View } from "react-native";
import { INFO_CARD_WORDS } from "@app/core";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { hitProps, MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { tileColumns, TILE_WIDTH } from "./layout";

/** what a tile needs: core's `InfoTile` fits it, and so does the lake chart's own cell */
export interface TileCell {
  readonly key: string;
  readonly question: string;
  readonly answer: string;
  readonly sub: string | null;
  readonly modelled: boolean;
  /** the screen reader's line */
  readonly label: string;
  /** (T2144) a link under the answer, in the tile */
  readonly link?: { readonly words: string; readonly testID: string; readonly onPress: () => void } | null;
}

export function InfoTileGrid({ tiles, caption, palette, testID }: {
  tiles: readonly TileCell[]; caption?: string | null; palette: Palette; testID: string;
}) {
  const columns = tileColumns(PixelRatio.getFontScale()), narrow = useNarrowWindow();   // (T2125) one in a row in a very narrow window: words broke in the middle
  const width = narrow ? "100%" : TILE_WIDTH[columns];
  return (
    <View testID={testID} style={{ gap: SPACE.s2 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "stretch", gap: SPACE.s2 }}>
        {tiles.map((t) => (
          <View key={t.key} testID={`info-tile-${t.key}`} {...(t.link ? null : { accessible: true, accessibilityLabel: t.label })}
                style={{ width, flexGrow: 0, borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box,
                         backgroundColor: palette.card, paddingVertical: SPACE.s2, paddingHorizontal: SPACE.s2, gap: 0 }}>
            {/* with a link in it the tile is no longer one thing to a screen reader: its answer is, and the link is the next */}
            <View {...(t.link ? { accessible: true, accessibilityLabel: t.label } : null)}>
              <Text style={{ ...TYPE.small, color: palette.sub }}>{t.question}</Text>
              <Text style={{ ...TYPE.figureBig, color: palette.ink }}>{t.answer}</Text>
              {t.sub ? <Text style={{ ...TYPE.small, color: palette.sub }}>{t.sub}</Text> : null}
            </View>
            {t.link && (
              <Pressable testID={t.link.testID} accessibilityRole="button" accessibilityLabel={t.link.words} onPress={t.link.onPress} {...hitProps({ w: 120, h: MIN_HIT })}
                         style={{ minHeight: MIN_HIT, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{t.link.words}</Text>
              </Pressable>
            )}
            {t.modelled && (
              <View style={{ alignSelf: "flex-start", marginTop: SPACE.s1, paddingHorizontal: SPACE.s2, borderWidth: 1,
                             borderColor: palette.sub, borderRadius: palette.r.chip }}>
                <Text testID={`info-tile-${t.key}-modelled`} style={{ ...TYPE.pill, color: palette.sub }}>{INFO_CARD_WORDS.modelled}</Text>
              </View>
            )}
          </View>
        ))}
      </View>
      {caption ? <Text testID={`${testID}-caption`} style={{ ...TYPE.small, color: palette.sub }}>{caption}</Text> : null}
    </View>
  );
}
