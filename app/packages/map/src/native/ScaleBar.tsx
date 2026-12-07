/**
 * THE PHONE MAP'S SCALE BAR (`PhoneMap.tsx`), drawn here (`../scale.ts` `metricScale`): the binding's is top-left only on
 * Android and in the device's units, so it sat under the status bar in miles. Updated when the camera settles, not per
 * frame of a pinch.
 */
import { PixelRatio, Text, View, useWindowDimensions } from "react-native";
import { GEOMETRY, type footRow } from "../chrome";
import type { MapChrome } from "../map-props";
import { metricScale } from "./scale";
import { TEXT_GROWTH_CAP } from "../textCap";

/** The web's `ScaleControl({ maxWidth: 92 })`. */
const SCALE_MAX_WIDTH = GEOMETRY.scaleMax;

export function ScaleBar({ at, row, furniture }: {
  /** where the camera last settled */
  at: { lat: number; zoom: number };
  row: ReturnType<typeof footRow>;
  furniture: MapChrome;
}) {
  const scale = metricScale(at.lat, at.zoom, SCALE_MAX_WIDTH);
  // (T1418) past the default text size the label ("5 km") is wider than a short ruler and was cut ("5 k…"): then, and only then,
  // the box is as wide as its label needs (the label's own size scales with the OS text size); the RULER under it stays the
  // measured length (the bar's length is the measurement). At the default size the box is the ruler, as before.
  useWindowDimensions();   // re-read when the OS text size changes
  const fontScale = Math.min(Math.max(PixelRatio.getFontScale() || 1, 1), TEXT_GROWTH_CAP);   // the label stops at the 2x cap
  const labelWidth = fontScale > 1 ? Math.ceil([...scale.label].length * 7.2 * fontScale) + 8 : 0;
  const ruler = Math.round(scale.width);
  return (
    // THE WEB'S SCALE BAR (controls.css `.maplibregl-ctrl-scale`): bottom-left (T424), a RULER — a hairline with a tick at
    // each end, the distance above its left end, a paper halo and no box — so the bar's LENGTH is the measurement
    // and the number only names it.
    // A SIBLING of the map, positioned in the map's own container — NOT a wrapper View around the map: wrapped,
    // the map's surface left a black rectangle over the next screen on Android when it unmounted (emulator, N2
    // review; the unwrapped map does not)
    <View pointerEvents="none" accessibilityLabel="scale"
          style={{ position: "absolute", left: row.scaleLeft, bottom: row.foot,
                   width: Math.max(ruler, labelWidth) }}>
      {/* (T1400) THE CARD UNDER THE RULER, over the map: a gauge label ("1.4× today") is a symbol in the map and can sit
          where the scale is; the map cannot keep a symbol clear of this view, so this is opaque and hides it. The web's
          scale has the same card (controls.css), 5 px round the ruler and a muted frame. */}
      <View pointerEvents="none"
            style={{ position: "absolute", left: -6, right: -6, top: -5, bottom: -6, backgroundColor: furniture.card,
                     borderWidth: 1, borderColor: furniture.sub }} />
      <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} numberOfLines={1}
            style={{ color: furniture.ink, fontSize: 12, lineHeight: 15, letterSpacing: 0.2, paddingLeft: 4,
                     marginBottom: 2, fontFamily: "Archivo_600SemiBold", fontVariant: ["tabular-nums"],
                     textShadowColor: furniture.card, textShadowRadius: 2, textShadowOffset: { width: 0, height: 0 } }}>
        {scale.label}
      </Text>
      <View style={{ height: 7, borderLeftWidth: 1.5, borderRightWidth: 1.5, borderBottomWidth: 1.5,
                     borderColor: furniture.ink, width: ruler }} />
    </View>
  );
}
