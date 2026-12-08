/**
 * THE PHONE MAP'S SCALE BAR (`PhoneMap.tsx`), drawn here (`../scale.ts` `metricScale`): the binding's is top-left only on
 * Android and in the device's units, so it sat under the status bar in miles. Updated when the camera settles, not per
 * frame of a pinch.
 */
import { PixelRatio, Text, View, useWindowDimensions } from "react-native";
import { GEOMETRY, scaleAt } from "../chrome";
import { SCALE_RULER as R } from "../geometry";
import type { MapChrome } from "../map-props";
import { metricScale } from "./scale";
import { TEXT_GROWTH_CAP } from "../textCap";

/** The web's `ScaleControl({ maxWidth: 92 })`. */
const SCALE_MAX_WIDTH = GEOMETRY.scaleMax;

export function ScaleBar({ at, insetTop, cornerHeight, furniture }: {
  /** where the camera last settled */
  at: { lat: number; zoom: number };
  /** the app's bar's foot (`MapProps.insetTop`): the scale stands under the day chip (`scaleAt`) */
  insetTop: number;
  /** the corner's measured height (`MapProps.cornerHeight`); absent: one day chip */
  cornerHeight?: number | undefined;
  furniture: MapChrome;
}) {
  const scale = metricScale(at.lat, at.zoom, SCALE_MAX_WIDTH);
  const place = scaleAt(insetTop, cornerHeight);
  // (T1418) past the default text size the label ("5 km") is wider than a short ruler and was cut ("5 k…"): then, and only then,
  // the box is as wide as its label needs (the label's own size scales with the OS text size); the RULER under it stays the
  // measured length (the bar's length is the measurement). At the default size the box is the ruler, as before.
  useWindowDimensions();   // re-read when the OS text size changes
  const fontScale = Math.min(Math.max(PixelRatio.getFontScale() || 1, 1), TEXT_GROWTH_CAP);   // the label stops at the 2x cap
  const labelWidth = fontScale > 1 ? Math.ceil([...scale.label].length * 7.2 * fontScale) + 2 * R.padLeft : 0;
  const ruler = Math.round(scale.width);
  return (
    // THE WEB'S SCALE BAR (controls.css `.maplibregl-ctrl-scale`): at the TOP under the day chip (T1464), a RULER — a hairline with a tick at
    // each end, the distance above its left end, a paper halo and no box — so the bar's LENGTH is the measurement
    // and the number only names it.
    // A SIBLING of the map, positioned in the map's own container — NOT a wrapper View around the map: wrapped,
    // the map's surface left a black rectangle over the next screen on Android when it unmounted (emulator, N2
    // review; the unwrapped map does not)
    <View pointerEvents="none" accessibilityLabel="scale"
          style={{ position: "absolute", left: place.left, top: place.top,
                   width: Math.max(ruler, labelWidth) }}>
      <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} numberOfLines={1}
            style={{ color: furniture.ink, fontSize: R.font, lineHeight: R.line, letterSpacing: R.track, paddingLeft: R.padLeft,
                     marginBottom: R.above, fontFamily: "Archivo_600SemiBold", fontVariant: ["tabular-nums"],
                     textShadowColor: furniture.card, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } }}>
        {scale.label}
      </Text>
      <View style={{ height: R.tick, borderLeftWidth: R.rule, borderRightWidth: R.rule, borderBottomWidth: R.rule,
                     borderColor: furniture.ink, width: ruler,
                     // (T1464) the paper halo round the ruler: no box (a gauge label may run under it; the owner's trade for the top)
                     boxShadow: `0 0 2px 1px ${furniture.card}` }} />
    </View>
  );
}
