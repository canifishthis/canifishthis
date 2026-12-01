/**
 * (T1332 stage C, owner's pick "B+A") THE ANSWER TILES of a water's Info card: the old key strip's cell, three a row and
 * wrapping onto more rows (two, then one, at larger text sizes: `tileColumns`), each a question, a big answer, a sub line,
 * and the MODELLED tag INSIDE the tile when the figure is a model's. A tile with no answer is not in the list (core drops it).
 * An OpenStreetMap value carries its † in its words; the caption under the grid says the credit. The words are core's.
 */
import { PixelRatio, View } from "react-native";
import { INFO_CARD_WORDS } from "@app/core";
import { Text } from "../Text";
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
}

export function InfoTileGrid({ tiles, caption, palette, testID }: {
  tiles: readonly TileCell[]; caption?: string | null; palette: Palette; testID: string;
}) {
  const width = TILE_WIDTH[tileColumns(PixelRatio.getFontScale())];
  return (
    <View testID={testID} style={{ gap: SPACE.s2 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s2 }}>
        {tiles.map((t) => (
          <View key={t.key} testID={`info-tile-${t.key}`} accessible accessibilityLabel={t.label}
                style={{ width, flexGrow: 0, borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box,
                         backgroundColor: palette.card, padding: SPACE.s3, gap: 2 }}>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{t.question}</Text>
            <Text style={{ ...TYPE.figureBig, color: palette.ink }}>{t.answer}</Text>
            {t.sub ? <Text style={{ ...TYPE.small, color: palette.sub }}>{t.sub}</Text> : null}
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
