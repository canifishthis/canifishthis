/** (T1315) Enter coordinates: decimal degrees or degrees and decimal minutes; the point is shown on the map before step 2. */
import { useEffect, useRef } from "react";
import { Platform, TextInput, View, type TextInputInstance } from "react-native";
import { ADD_SPOT_WORDS as W, latLon } from "@app/core";
import { useDebounced, type AddSpotApi } from "@app/ui";
import type { TileEndpoints } from "@app/map";
import { Text } from "../Text";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { KeyboardBar } from "../KeyboardBar";
import { useBarId } from "../useBarId";
import { MiniMap } from "../MiniMap";
import { CAPPED_SCALE, TYPE } from "../type";
import type { Palette } from "../theme";
import { fieldStyle } from "./SpotStep";

const COORDS_BAR = "add-coords-bar";
/** (T1700) how long the typing rests before the small map moves: a map is not opened again for every digit */
const MAP_REST_MS = 400;

export function CoordsView({ palette, add, tiles, theme }: { palette: Palette; add: AddSpotApi; tiles: TileEndpoints; theme: string }) {
  const c = add.coords;
  const bar = useBarId(COORDS_BAR);
  // (T2155) the page opens with the keyboard up. An iPhone's `autoFocus` raises it before the bar has found its field, and the bar was not seen
  // until something was typed: there the field is focused once the page, bar and all, is up
  const ios = Platform.select({ ios: true, default: false });
  const field = useRef<TextInputInstance>(null);
  useEffect(() => { if (ios) field.current?.focus(); }, [ios]);
  // (T1700) a map's camera is where it OPENS, so each new point opens the map again (`key`), once the typing rests: the first digits
  // alone are a point too, kilometres away
  const at = useDebounced(c?.ok ? `${c.point.lat},${c.point.lon}` : null, MAP_REST_MS);
  const [lat, lon] = (at ?? "").split(",").map(Number) as [number, number];
  return (
    <View style={{ gap: 14 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{W.coordsTitle}</Text>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{W.coordsHint}</Text>
      <TextInput ref={field} maxFontSizeMultiplier={CAPPED_SCALE} value={add.coordsText} onChangeText={add.setCoordsText} autoFocus={!ios} autoCapitalize="characters" autoCorrect={false}
                 inputAccessoryViewID={bar} accessibilityLabel={W.coordsField} testID="add-coords-field"
                 placeholder="49.0975, -121.9671" placeholderTextColor={palette.faint} style={fieldStyle(palette)} />
      {c && !c.ok && <ErrorState palette={palette} message={c.why} />}
      {c?.ok && (
        <View style={{ gap: 8 }}>
          <Text testID="add-coords-found" style={{ ...TYPE.bodyStrong, color: palette.accent }}>{W.coordsFound(latLon(c.point))}</Text>
          {at === null ? <View style={{ height: 220 }} />
            : <MiniMap key={at} at={tiles} palette={palette} theme={theme} camera={{ lat, lon, zoom: 13 }} height={220} bare marker={{ lat, lon }} />}
        </View>
      )}
      <Button palette={palette} label={W.coordsUse} onPress={c?.ok ? add.useCoords : undefined} testID="add-coords-use" />
      <KeyboardBar id={bar} palette={palette}>
        <Button palette={palette} label={W.coordsUse} onPress={c?.ok ? add.useCoords : undefined} testID={`${COORDS_BAR}-use`} />
      </KeyboardBar>
    </View>
  );
}
