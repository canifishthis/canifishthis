/** (T1315) Enter coordinates: decimal degrees or degrees and decimal minutes; the point is shown on the map before step 2. */
import { TextInput, View } from "react-native";
import { ADD_SPOT_WORDS as W, latLon } from "@app/core";
import type { AddSpotApi } from "@app/ui";
import type { TileEndpoints } from "@app/map";
import { Text } from "../Text";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { KeyboardBar } from "../KeyboardBar";
import { MiniMap } from "../MiniMap";
import { CAPPED_SCALE, TYPE } from "../type";
import type { Palette } from "../theme";
import { fieldStyle } from "./SpotStep";

const COORDS_BAR = "add-coords-bar";

export function CoordsView({ palette, add, tiles, theme }: { palette: Palette; add: AddSpotApi; tiles: TileEndpoints; theme: string }) {
  const c = add.coords;
  return (
    <View style={{ gap: 14 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{W.coordsTitle}</Text>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{W.coordsHint}</Text>
      <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={add.coordsText} onChangeText={add.setCoordsText} autoFocus autoCapitalize="characters" autoCorrect={false}
                 inputAccessoryViewID={COORDS_BAR} accessibilityLabel={W.coordsField} testID="add-coords-field"
                 placeholder="49.0975, -121.9671" placeholderTextColor={palette.faint} style={fieldStyle(palette)} />
      {c && !c.ok && <ErrorState palette={palette} message={c.why} />}
      {c?.ok && (
        <View style={{ gap: 8 }}>
          <Text testID="add-coords-found" style={{ ...TYPE.bodyStrong, color: palette.accent }}>{W.coordsFound(latLon(c.point))}</Text>
          <MiniMap at={tiles} palette={palette} theme={theme} camera={{ ...c.point, zoom: 13 }} height={220} bare marker={c.point} />
        </View>
      )}
      <Button palette={palette} label={W.coordsUse} onPress={c?.ok ? add.useCoords : undefined} testID="add-coords-use" />
      <KeyboardBar id={COORDS_BAR} palette={palette}>
        <Button palette={palette} label={W.coordsUse} onPress={c?.ok ? add.useCoords : undefined} testID={`${COORDS_BAR}-use`} />
      </KeyboardBar>
    </View>
  );
}
