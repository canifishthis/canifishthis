/**
 * WHAT THE COLOURS MEAN, and why the map is grey when it is (T62 3.4: out of the Shell, unchanged).
 *
 * THE LEGEND BELONGS TO THE MAP, so it goes when the map does: in water mode (any view, from either map) the browse
 * map is not on screen, and a Showing control or ramp there would control nothing a reader can see. THE MAP TAB HAS A
 * LEGEND ONLY WHEN SOMETHING IS COLOURED BY A VALUE: the day's status (once the index is in), or the lakes' Stocked
 * colouring. Plain water needs no key. Whether it is shown is the Shell's call; what it says is here.
 *
 * T1189: THIS FILE IS A DISPATCHER NOW. Each map tab's foot is its own file, so a lane that changes one never opens this one or the
 * Shell: `RulesFoot.tsx` (the Rules floating line and its key), `ConditionsFoot.tsx`, `InfoFoot.tsx`. What stays here is what is
 * the map's whatever the tab: the foot's inset and the pair banner.
 */
import { View } from "react-native";
import { Text } from "../Text";
import { RUN_WORDS, unprovenLine } from "@app/core";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import type { HeldLookStore } from "@app/ui";
import type { MapColouring } from "./useMapColouring";
import { ConditionsFoot } from "./ConditionsFoot";
import { RulesFoot } from "./RulesFoot";

/**
 * (T904) how far the map's scale bar, attribution and gauge-only chip sit above its bottom edge: the foot's height, except
 * on the desktop class where every map tab's key is a card floating at the middle (`legendCard`), when they stay at the map's own corners.
 */
export function mapFootInset(tabsRail: boolean, tab: string, footH: number): number {
  return tabsRail && (tab === "conditions" || tab === "map" || tab === "runs") ? 0 : footH;
}

/** The Rules or Conditions map's foot (the Info map's is `InfoFoot`, drawn by the Shell's `MapFoot`). */
export function MapLegend({ col, conditions, palette, theme, mapDay, look, onLine }: {
  col: MapColouring;
  /** The Conditions tab's foot (a ramp), else the Rules tab's (the floating line and its key, or the water colouring's key). */
  conditions: boolean;
  palette: Palette; theme: string;
  /** The day shown: the legend says "Closed on Oct 10" for it. */
  mapDay: Date | null;
  look?: HeldLookStore<unknown>;
  /** the floating line's own height, for the © (`footCreditsInset`) */
  onLine?: (h: number) => void;
}) {
  return conditions
    ? <ConditionsFoot col={col} palette={palette} theme={theme} onLine={onLine} />
    : <RulesFoot col={col} palette={palette} theme={theme} mapDay={mapDay} look={look} onLine={onLine} />;
}

/**
 * SAY WHY THE MAP IS GREY.
 *
 * Refusing to colour a mixed pair is only half the fix — an uncoloured map and a map
 * whose data is unusable look identical, and that ambiguity IS the bug this guards:
 * when it happened, the Conditions map went quietly grey and read as a slow feed.
 * So the refusal is stated, in the one place a reader is already looking for what
 * the colours mean.
 */
export function PairBanner({ col, palette }: { col: MapColouring; palette: Palette }) {
  const { mixedPair, unproven, vintage, runsProblem } = col;
  return (
    <>
      {/* (T367, owner 2026-11-03) the Runs tab's map drawn bare says why, where the eye is: a bar over the map */}
      {runsProblem && (
        <View testID="runs-problem" accessibilityRole="alert"
              style={{ paddingVertical: 8, paddingHorizontal: 12, backgroundColor: palette.noAccessBand,
                       borderLeftWidth: 4, borderLeftColor: palette.warning }}>
          <Text style={{ ...TYPE.metaBold, color: palette.ink }}>
            {runsProblem === "stale" ? RUN_WORDS.stale : RUN_WORDS.failed}
          </Text>
        </View>
      )}
      {mixedPair && (
        <View style={{ paddingVertical: 8, paddingHorizontal: 12,
                       backgroundColor: palette.closed }}>
          {/* The error red is the closed red, and its words the on-accent knock-out — the
              same pair a danger button wears. It was its own #7A1F2B behind a white typed
              in twice, a third red with no theme. */}
          <Text style={{ color: palette.onAccent, fontSize: 12, fontWeight: "600" }}>
            Map data is out of step — the tiles and the data bundle came from different
            builds, so nothing is coloured. Rebuild or re-download both.
          </Text>
          <Text style={{ color: palette.onAccent, fontSize: 11, opacity: 0.85, marginTop: 2 }}>
            tiles {vintage.tiles ?? "unknown"} · bundle {vintage.data ?? "unknown"}
          </Text>
        </View>
      )}
      {unproven && (
        <Text style={{ paddingVertical: 6, paddingHorizontal: 12, color: palette.sub, fontSize: 12 }}>
          {unprovenLine(vintage.data)}
        </Text>
      )}
    </>
  );
}
