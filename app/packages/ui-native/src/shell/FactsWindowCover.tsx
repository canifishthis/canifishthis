/**
 * (T1629, owner 2026-12-17: "switching tabs in the card ... causes a big very fast flash where map loads in then jumps") THE FACTS WINDOW'S
 * COVER: while the browse map under the card has not yet drawn the window's fit, the slot is this plain box with the loading words (the
 * look Conditions shows while its pane is not ready, and the charted lake's `info-depth-map-space`), never the map at the old camera or in
 * the old look. Option A of the ticket: the owner's pick of the cover's look is open; A is the default to build with.
 */
import { StyleSheet, View } from "react-native";
import { WATER_SCREEN_WORDS } from "@app/core";
import { LoadingState } from "../LoadingState";
import type { Palette } from "../theme";

export function FactsWindowCover({ palette, testID }: { palette: Palette; testID: string }) {
  return (
    <View testID={testID} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: palette.tint, justifyContent: "center" }]}>
      <LoadingState palette={palette} size={64} label={WATER_SCREEN_WORDS.loading} style={{ alignItems: "center" }} />
    </View>
  );
}
