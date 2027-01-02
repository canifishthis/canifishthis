/**
 * (T2102, owner 2026-12-28 "Only the tour") THE TOUR'S COLOURS CARD: the three colours of the Rules map with words, each drawn as the map and
 * its key draw it now (theme, colour-blind set, satellite), so a new reader learns that two of them are open. Null while the map shows other
 * colours (Salmon, Stocked, Depth): the card's words stand alone there.
 */
import { WALKTHROUGH_WORDS } from "@app/core";
import { closedCueColour } from "@app/map/colours";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Outlined, StripedSwatch } from "../Chrome";
import { LegendRow, Swatch, SWATCH_CELL } from "../Legend";
import { Text } from "../Text";
import { onSatellite, satelliteKeyEdge, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import type { MapColouring } from "./useMapColouring";

export interface GuideColours {
  /** the three lines; null: the map shows other colours */
  readonly rows: ReactNode;
  /** the lines, aloud */
  readonly said: string;
}

const LINES = ["closed", "own", "base"] as const;

export function guideColours(col: Pick<MapColouring, "regsLayer" | "layers" | "mm">, drawn: Palette, theme: string): GuideColours {
  const sat = col.mm.waterOnImagery, salmon = col.regsLayer === "salmon";
  const palette = sat ? onSatellite(drawn, theme) : drawn;
  const words = WALKTHROUGH_WORDS.colours, cue = closedCueColour(theme);
  const shown = !salmon && col.layers.water.drawn === "regulations";
  return {
    rows: shown ? (
      <View testID="guide-colours" style={{ rowGap: SPACE.s1 }}>
        {LINES.map((s) => (
          <LegendRow key={s} palette={palette} testID={`guide-colour-${s}`} swatch={(
            <Outlined outline={sat ? satelliteKeyEdge(palette, palette.waterStatus[s]) : undefined}>
              {s === "closed" ? <StripedSwatch colour={palette.waterStatus[s]} stripe={cue} width={SWATCH_CELL} />
                : <Swatch kind="line" colour={palette.waterStatus[s]} />}
            </Outlined>)}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{words[s]}</Text>
          </LegendRow>
        ))}
      </View>
    ) : null,
    said: shown ? LINES.map((s) => `${words[s]}.`).join(" ") : "",
  };
}
