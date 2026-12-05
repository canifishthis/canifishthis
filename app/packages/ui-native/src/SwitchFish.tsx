/**
 * (T1428, owner 2026-12-05: fish pictures "Painted (Recommended)") THE TWO FISH THAT NAME THE TWO MODES: a painted rainbow trout
 * for Game fish and a painted sockeye for Salmon (public domain, `switch-fish.generated.ts`). Drawn wherever the app names the
 * two modes: the map's switch (`RegsLayerStrip`) and the species list's group labels (`KeepBlocks`). A picture beside words:
 * hidden from a screen reader, the words say it. No logic.
 */
import { Image } from "react-native";
import { SWITCH_FISH } from "./switch-fish.generated";

/** how wide the picture is drawn (CSS px): the painted fish read at this size, light and dark; the file is 2x this (64 px) */
export const SWITCH_FISH_WIDTH = 32;

export type SwitchFishKind = keyof typeof SWITCH_FISH;

export function SwitchFish({ kind, testID }: { kind: SwitchFishKind; testID?: string }) {
  const f = SWITCH_FISH[kind];
  return (
    <Image testID={testID} source={{ uri: f.uri }} accessible={false} accessibilityIgnoresInvertColors importantForAccessibility="no"
           resizeMode="contain" style={{ width: SWITCH_FISH_WIDTH, height: Math.round(SWITCH_FISH_WIDTH * f.height / f.width) }} />
  );
}
