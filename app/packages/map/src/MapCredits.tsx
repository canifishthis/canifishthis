/**
 * (T424, T1462) THE MAP'S CREDITS, ONE COMPONENT FOR BOTH MAPS: our printed credit words (`words`, core's, bare, at the right
 * edge of the row over the foot line, `PrintedCredit`); a tap on them opens a card naming every source drawn (`creditLines(look)`,
 * credits.ts, the only list). Neither renderer's own attribution control is on (the web's HTML one and the binding's "i"
 * differed in what they listed), so the wording, order and look are the same on the web and the phone, and the licences'
 * wording is ours to keep right: ODbL's "© OpenStreetMap contributors" is in the printed words and linked in the card's
 * Basemap and Streams-and-rules lines. The imagery provider's badge (`IMAGERY.badge`; Esri's "Powered by Esri") stays visible
 * in the row while its imagery is the ground (Esri's own requirement). A bare map (an illustration) draws none; the page that
 * carries it credits the data.
 *
 * THE OPEN CARD is a Modal (T729), centred over everything, never under the legend.
 * The map UI rule: square corners, a card, our type, no loose text.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { IMAGERY } from "@app/core";
import { GEOMETRY, type FootRow } from "./chrome";
import { badgeShown, creditLines, linkAt, type CreditPart, type MapAt } from "./credits";
import type { Look } from "./look";
import type { MapChrome } from "./map-props";
import { PrintedCredit } from "./PrintedCredit";
import { TEXT_GROWTH_CAP } from "./textCap";

const TEXT = "Archivo_400Regular", SEMI = "Archivo_600SemiBold";

/** A link leaves through the app's one way (`onOpenLink`); with none given the licence is named, not linked. */
function Parts({ parts, chrome, onOpenLink, where }: { parts: readonly CreditPart[]; chrome: MapChrome;
                                                onOpenLink: ((url: string) => void) | undefined; where: (() => MapAt) | undefined }) {
  return (
    <>
      {parts.map((p, i) => typeof p === "string" || !onOpenLink
        ? <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} key={i}>{typeof p === "string" ? p : p.text}</Text>
        : <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} key={i} accessibilityRole="link" onPress={() => onOpenLink(linkAt(p.href, where ? where() : null))}
                style={{ color: chrome.accent, textDecorationLine: "underline" }}>{p.text}</Text>)}
    </>
  );
}

const ownBack = (_open: boolean, close: () => void) => close;
/** No platform back around the card (the map alone): its children as they are. */
function NoWrap({ children }: { onBack: () => void; children: ReactNode }) { return <>{children}</>; }

export function MapCredits({ look, chrome, row, insetLeft = 0, words, mapWidth, onOpenLink, where, onLongPress, useBackLayer = ownBack, modalBack: Back = NoWrap }: {
  look: Pick<Look, "view" | "modes" | "groups" | "basemap">; chrome: MapChrome;
  /** (T1431) the row over the foot line this draws in (`footRow`) */
  row: FootRow;
  /** how far the map's left edge is covered (the web's desktop nav rail, MapProps.insetLeft): the row starts after it */
  insetLeft?: number;
  /** (T1462) the printed words (core's, per engine and ground), bare at the row's right edge; a tap on them opens the card */
  words: string;
  /** (T1435) the map's own width when it is narrower than the window (a small map in a card): the line wraps inside it */
  mapWidth?: number | undefined;
  onOpenLink?: ((url: string) => void) | undefined;
  /** (T1411) where the map is looking, read when a link that names it is opened (Mapbox's "Improve this map") */
  where?: (() => MapAt) | undefined;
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
  const badge = badgeShown(look.basemap);
  // (T729) the card's spacing from the window's edge, its own (not the chip's grid)
  const EDGE = 8;
  return (
    <>
      <PrintedCredit words={words} chrome={chrome} right={row.wordsRight} foot={row.wordsBottom}
                     maxWidth={Math.max(G.wordsMin, (mapWidth || width) - insetLeft - row.wordsLeft - row.wordsRight)}
                     open={on} onPress={() => setOn((v) => !v)} onLongPress={onLongPress} />
      {badge && (
        // Esri's required credit, in the row after the scale (it reads, it takes no press)
        <View testID="esri-badge" pointerEvents="none"
              style={{ position: "absolute", left: row.badgeLeft + insetLeft, bottom: row.badgeBottom, height: G.chip, justifyContent: "center",
                       paddingHorizontal: 6, backgroundColor: chrome.card, borderWidth: 1, borderColor: chrome.ink }}>
          <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: TEXT, fontSize: 12, lineHeight: 14 }}>{IMAGERY.badge}</Text>
        </View>
      )}
      {on && (
        // (T729) THE OPEN CARD IS IN A MODAL: drawn inside the map it sat under the app's own overlays (the legend and the
        // keys in the foot block are siblings of the map, painted over it), so a tap on the credit words opened a card nobody could
        // read. A Modal is above every one of them, whatever the legend's height or state; centred and capped to the
        // window, so it is inside the screen and whole. Closing is as before (Close, the words are under it) plus the dim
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
                  <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: SEMI, fontSize: 13, lineHeight: 16 }}>Map credits</Text>
                  <Pressable testID="map-credits-close" accessibilityRole="button" accessibilityLabel="Close the credits"
                             onPress={() => setOn(false)} hitSlop={10}
                             style={{ paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: chrome.ink }}>
                    <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: SEMI, fontSize: 12, lineHeight: 15 }}>Close</Text>
                  </Pressable>
                </View>
                {lines.map((l) => (
                  <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} key={l.id} testID={`map-credit-${l.id}`}
                        style={{ color: chrome.sub, fontFamily: TEXT, fontSize: 12, lineHeight: 16 }}>
                    <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: SEMI }}>{`${l.label}: `}</Text>
                    <Parts parts={l.parts} chrome={chrome} onOpenLink={onOpenLink} where={where} />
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
