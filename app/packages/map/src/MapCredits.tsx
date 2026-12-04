/**
 * (T424) THE MAP'S CREDITS, ONE COMPONENT FOR BOTH MAPS: a plain "©" (T1399: text, no frame or ground, 44 px press) at the map's bottom-right that opens a card
 * naming every source drawn (`creditLines(look)`, credits.ts — the only list). Neither renderer's own attribution control
 * is on any more (the web's HTML one and the binding's "i" differed in what they listed and how), so the wording, order
 * and look are the same on the web and the phone, and the licences' wording is ours to keep right: ODbL's
 * "© OpenStreetMap contributors" is linked in the card's Basemap and Streams-and-rules lines, one tap from the map;
 * the imagery provider's badge (`IMAGERY.badge`; Esri's "Powered by Esri") stays visible beside the chip while its imagery
 * is the ground (Esri's own requirement).
 *
 * THE OPEN CARD is a Modal (T729), centred over everything, never under the legend. WHERE (the chip): bottom-right, `GEOMETRY.right` from the edge and `insetBottom` over the foot block (the legend and its bar, a
 * sheet). The scale bar is bottom-LEFT (`GEOMETRY.scaleLeft`), so the two can never meet: `GEOMETRY` is what a test checks
 * at the narrowest width. A bare map (an illustration) draws none; the page that carries it credits the data.
 * The map UI rule: square corners, a card, our type, no loose text.
 *
 * STARTS CLOSED (owner 2026-12-04, T1399): no credit line is open on a fresh load, on any map; the plain © is the whole credit
 * until it is tapped, and the card it opens names every source ("© OpenStreetMap contributors" linked in its Basemap line).
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { IMAGERY } from "@app/core";
import { GEOMETRY } from "./chrome";
import { creditLines, type CreditPart } from "./credits";
import type { Look } from "./look";
import type { MapChrome } from "./map-props";

const TEXT = "Archivo_400Regular", SEMI = "Archivo_600SemiBold";

/** A link leaves through the app's one way (`onOpenLink`); with none given the licence is named, not linked. */
function Parts({ parts, chrome, onOpenLink }: { parts: readonly CreditPart[]; chrome: MapChrome;
                                                onOpenLink: ((url: string) => void) | undefined }) {
  return (
    <>
      {parts.map((p, i) => typeof p === "string" || !onOpenLink
        ? <Text key={i}>{typeof p === "string" ? p : p.text}</Text>
        : <Text key={i} accessibilityRole="link" onPress={() => onOpenLink(p.href)}
                style={{ color: chrome.accent, textDecorationLine: "underline" }}>{p.text}</Text>)}
    </>
  );
}

const ownBack = (_open: boolean, close: () => void) => close;
/** No platform back around the card (the map alone): its children as they are. */
function NoWrap({ children }: { onBack: () => void; children: ReactNode }) { return <>{children}</>; }

export function MapCredits({ look, chrome, insetBottom = 0, onOpenLink, onLongPress, useBackLayer = ownBack, modalBack: Back = NoWrap }: {
  look: Pick<Look, "view" | "modes" | "groups" | "basemap">; chrome: MapChrome; insetBottom?: number;
  onOpenLink?: ((url: string) => void) | undefined;
  /** (T729) the app's one back for the open card (MapProps.useBackLayer); absent: the card's own close */
  useBackLayer?: ((open: boolean, close: () => void) => () => void) | undefined;
  /** (T723) the platform's back around the open card (MapProps.modalBack: the iOS left-edge swipe); absent: none */
  modalBack?: ComponentType<{ onBack: () => void; children: ReactNode }> | undefined;
  /** (T420) a lab build's way into the map lab (`MapLab`); none in any other build */
  onLongPress?: (() => void) | undefined;
}) {
  const [on, setOn] = useState(false);
  const requestClose = useBackLayer(on, () => setOn(false));
  // (T729) THE CARD DESCRIBES THE LOOK IT WAS OPENED ON: a tab change (Map, Conditions, Runs) changes the look, and the card
  // goes with it, scrim and all. One rule: if the card is not what the reader asked for, nothing of it is in the tree
  // (the Modal is rendered only while `on`, so a scrim can never outlive its card).
  const lookSig = JSON.stringify([look.view, look.modes, look.groups, look.basemap]);
  useEffect(() => { setOn(false); }, [lookSig]);
  const lines = creditLines(look);
  const G = GEOMETRY;
  const { width, height } = useWindowDimensions();
  // (T1212) the chip's own foot, on the grid; its 44 px press reaches `out` further each way (the box is that much further out)
  const bottom = G.bottom + insetBottom;
  const out = (G.target - G.chip) / 2;
  const badge = look.basemap === "satellite" && IMAGERY.badge !== null;
  // (T729) the card's spacing from the window's edge, its own (not the chip's grid)
  const EDGE = 8;
  return (
    <>
      {/* (T1212, owner 2026-11-26: "the attribution moved to botton corner") THE © IN THE CORNER: bottom-right, `G.right` in
          and `G.bottom` up from the map's foot or from a bar across it (`insetBottom`), a 44 px press; Esri's badge, while
          its imagery is drawn, stands over it rather than beside it, so it never reaches the key chip at the left */}
      <View testID="map-credits" pointerEvents="box-none"
            style={{ position: "absolute", right: G.right - out, bottom: bottom - out, flexDirection: "column", alignItems: "flex-end" }}>
        {badge && (
          <View testID="esri-badge" pointerEvents="none"
                style={{ height: G.chip, justifyContent: "center", paddingHorizontal: 6, backgroundColor: chrome.card, marginRight: out,
                         borderWidth: 1, borderColor: chrome.ink }}>
            <Text style={{ color: chrome.ink, fontFamily: TEXT, fontSize: 12, lineHeight: 14 }}>{IMAGERY.badge}</Text>
          </View>
        )}
        <Pressable testID="map-credits-chip" accessibilityRole="button" accessibilityLabel="Map credits"
                   aria-expanded={on} onPress={() => setOn((v) => !v)} onLongPress={onLongPress}
                   style={{ width: G.target, height: G.target, alignItems: "center", justifyContent: "center" }}>
          {/* (T1399, T1372 item 6) PLAIN TEXT, not a button: no frame, no ground. The press stays 44 x 44 (the Pressable above); a `card`
              halo keeps the glyph readable over any map colour; `sub` for a quiet credit, `ink` while its card is open */}
          <View testID="map-credits-face" style={{ width: G.chip, height: G.chip, alignItems: "center", justifyContent: "center" }}>
            {/* the glyph grows with the system text to 1.3 (a phone tab bar's cap, ui-native type.ts LABEL_SCALE) */}
            <Text maxFontSizeMultiplier={1.3}
                  style={{ color: on ? chrome.ink : chrome.sub, fontFamily: SEMI, fontSize: 15, lineHeight: 18, textDecorationLine: "underline",
                           textShadowColor: chrome.card, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } }}>©</Text>
          </View>
        </Pressable>
      </View>
      {on && (
        // (T729) THE OPEN CARD IS IN A MODAL: drawn inside the map it sat under the app's own overlays (the legend and the
        // keys in the foot block are siblings of the map, painted over it), so a tap on the © opened a card nobody could
        // read. A Modal is above every one of them, whatever the legend's height or state; centred and capped to the
        // window, so it is inside the screen and whole. Closing is as before (Close, the chip is under it) plus the dim
        // and the system back.
        // (T723) inside it, the platform's back (the iOS left-edge swipe) calls the card's one back, as Android's back does
        // through `onRequestClose`; without it the swipe only closed the card by landing on the scrim as a tap
        <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={requestClose}>
          <Back onBack={requestClose}>
          <Pressable testID="map-credits-scrim" accessibilityLabel="Close the credits" onPress={() => setOn(false)}
                     style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: EDGE * 2,
                              backgroundColor: chrome.scrim }}>
            <View testID="map-credits-card" accessibilityRole="summary" accessibilityLabel="Map credits"
                  onStartShouldSetResponder={() => true}
                  style={{ width: Math.min(G.cardMax, width - 4 * EDGE), maxHeight: Math.max(160, height - 8 * EDGE),
                           backgroundColor: chrome.card, borderWidth: 1,
                           borderColor: chrome.ink, boxShadow: `2px 2px 0 ${chrome.shadow}` }}>
              <ScrollView contentContainerStyle={{ padding: 10, gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={{ color: chrome.ink, fontFamily: SEMI, fontSize: 13, lineHeight: 16 }}>Map credits</Text>
                  <Pressable testID="map-credits-close" accessibilityRole="button" accessibilityLabel="Close the credits"
                             onPress={() => setOn(false)} hitSlop={10}
                             style={{ paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: chrome.ink }}>
                    <Text style={{ color: chrome.ink, fontFamily: SEMI, fontSize: 12, lineHeight: 15 }}>Close</Text>
                  </Pressable>
                </View>
                {lines.map((l) => (
                  <Text key={l.id} testID={`map-credit-${l.id}`}
                        style={{ color: chrome.sub, fontFamily: TEXT, fontSize: 12, lineHeight: 16 }}>
                    <Text style={{ color: chrome.ink, fontFamily: SEMI }}>{`${l.label}: `}</Text>
                    <Parts parts={l.parts} chrome={chrome} onOpenLink={onOpenLink} />
                  </Text>
                ))}
              </ScrollView>
            </View>
          </Pressable>
          </Back>
        </Modal>
      )}
    </>
  );
}
