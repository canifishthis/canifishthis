/**
 * WHAT THE PHONE MAP DRAWS OVER ITSELF (`PhoneMap.tsx`), siblings of the map in its own container — never a wrapper
 * View round it (wrapped, the map's surface left a black rectangle over the next screen on Android when it unmounted):
 * the spot and boundary marks' buttons for a screen reader, (T621) a small map's + / − and a titled pin's words.
 * The credits are `../MapCredits.tsx` and the scale bar `ScaleBar.tsx`.
 */
import { Pressable, Text, View } from "react-native";
import { now as clockNow, type SpotMarker } from "@app/core";
import { PHONE_ZOOM } from "../chrome";
import type { MapChrome } from "../map-props";
import type { MapRenderer } from "../contract";
import type { MapProps } from "../map-props";
import { pressSpot } from "../spots";
import type { Live } from "./live";
import { TEXT_GROWTH_CAP } from "../textCap";

export function MapOverlays({ live, renderer, spots, spotsSaid, marks, onPressMark, zoomControls, insetTop, furniture, callout }: {
  live: Live;
  renderer: MapRenderer;
  spots: MapProps["spots"];
  spotsSaid: readonly SpotMarker[];
  marks: MapProps["marks"];
  onPressMark: MapProps["onPressMark"];
  zoomControls: MapProps["zoomControls"];
  insetTop: number;
  furniture: MapChrome;
  callout: { title: string; x: number; y: number } | null;
}) {
  return (
    <>
      {/* (T316) the spot marks' buttons, for a screen reader only, as the boundary marks' below; (T674) only for the
          marks on the map now (`spotsInView`): a spot the camera has left is neither announced nor reachable */}
      {spots && spotsSaid.length ? (
        <View style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "hidden" }}>
          {spotsSaid.map((mk) => (
            <Pressable key={mk.key} testID={`spot-mark:${mk.key}`} accessibilityRole="button" aria-label={mk.a11y}
                       onPress={() => pressSpot(mk, spots, (c, o) => renderer.easeTo(c, o))}>
              <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP}>{mk.label ?? ""}</Text>
            </Pressable>))}
        </View>) : null}
      {/* (T317) the marks' buttons, for a screen reader only: 1 px, out of the way, never moved with the map */}
      {marks?.length ? (
        <View style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "hidden" }}>
          {marks.map((k, i) => (
            <Pressable key={i} onPress={() => onPressMark?.(i)} accessibilityRole="button" aria-label={k.a11y}>
              <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP}>{k.label ?? ""}</Text>
            </Pressable>))}
        </View>) : null}
      {zoomControls ? (
        // (T621, G15) the + / − a small map in a scrolling sheet owes a reader (MapProps.zoomControls): the web has them from
        // MapLibre's NavigationControl, top-right, square, a hard ink edge. One level a press, inside the camera's limits.
        <View accessibilityLabel="zoom" style={{ position: "absolute", right: PHONE_ZOOM.edge, top: PHONE_ZOOM.edge + insetTop, borderWidth: 1.5, borderColor: furniture.ink,
                                                backgroundColor: furniture.card }}>
          {([["Zoom in", "+", 1], ["Zoom out", "\u2212", -1]] as const).map(([label, glyph, dir]) => (
            <Pressable key={label} accessibilityRole="button" aria-label={label} testID={`zoom:${dir}`}
                       style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center",
                                borderTopWidth: dir === -1 ? 1.5 : 0, borderColor: furniture.ink }}
                       onPress={() => renderer.easeTo({ ...live.camNow.current, zoom: live.asked.current.next(live.camNow.current.zoom, dir, clockNow()) }, { duration: 250 })}>
              <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: furniture.ink, fontSize: 20, lineHeight: 22, fontFamily: "Archivo_600SemiBold" }}>{glyph}</Text>
            </Pressable>))}
        </View>) : null}
      {callout ? (
        // (T621, G19) the web's popup: the pin's words in a card above the press, never over a tap (it takes none)
        <View pointerEvents="none" accessibilityLiveRegion="polite" testID="pin-callout"
              style={{ position: "absolute", left: Math.max(8, callout.x - 90), top: Math.max(8, callout.y - 64), width: 180,
                       paddingHorizontal: 8, paddingVertical: 5, backgroundColor: furniture.card,
                       borderWidth: 1.5, borderColor: furniture.ink }}>
          <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: furniture.ink, fontSize: 12, lineHeight: 15, fontFamily: "Archivo_600SemiBold" }}>{callout.title}</Text>
        </View>) : null}
    </>
  );
}
