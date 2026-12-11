/**
 * (T424, T1464) THE MAP'S CREDITS, ONE COMPONENT FOR BOTH MAPS: our printed credit words (`words`, core's, bare, at the right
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
import { IMAGERY, P2, P2_WORDS } from "@app/core";
import { GEOMETRY, foldMarkColour, type FootRow } from "./chrome";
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

export function MapCredits({ look, chrome, row: row0, insetLeft = 0, words, mapWidth, onOpenLink, where, onLongPress, useBackLayer = ownBack, modalBack: Back = NoWrap }: {
  look: Pick<Look, "view" | "modes" | "groups" | "basemap">; chrome: MapChrome;
  /** (T1431) the row over the foot line this draws in (`footRow`) */
  row: FootRow;
  /** how far the map's left edge is covered (the web's desktop nav rail, MapProps.insetLeft): the row starts after it */
  insetLeft?: number;
  /** (T1464) the printed words (core's, per engine and ground), bare at the row's right edge; a tap on them opens the card */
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
  // (P2 proposal, dev only) `?p2credits=b`: the words fold into an (i) after `foldMs` or the first press on the page; the (i) opens them again
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    if (P2.credits !== "b" || folded || P2.foldOpen) return;
    const t = setTimeout(() => setFolded(true), P2.foldMs);
    const d = (globalThis as { document?: { addEventListener: (k: string, f: () => void) => void; removeEventListener: (k: string, f: () => void) => void } }).document;
    const f = () => setFolded(true);
    d?.addEventListener("pointerdown", f);
    return () => { clearTimeout(t); d?.removeEventListener("pointerdown", f); };
  }, [folded]);
  const requestClose = useBackLayer(on, () => setOn(false));
  // (T729) THE CARD DESCRIBES THE LOOK IT WAS OPENED ON: a tab change (Map, Conditions, Runs) changes the look, and the card
  // goes with it, scrim and all. One rule: if the card is not what the reader asked for, nothing of it is in the tree
  // (the Modal is rendered only while `on`, so a scrim can never outlive its card).
  const lookSig = JSON.stringify([look.view, look.modes, look.groups, look.basemap]);
  useEffect(() => { setOn(false); }, [lookSig]);
  const lines = creditLines(look);
  const G = GEOMETRY;
  // (P2 proposal, dev only) the credits row UNDER the key and the switch: at the map's foot, `creditRow` tall (the foot line keeps that room)
  const row: FootRow = P2.credits
    ? { ...row0, foot: 0, wordsBottom: Math.round((P2.creditRow - G.lineHeight) / 2), badgeBottom: Math.round((P2.creditRow - G.chip) / 2) }
    : row0;
  const { width, height } = useWindowDimensions();
  const badge = badgeShown(look.basemap);
  const one = P2.fold === "g" || P2.fold === "h";   // (round 6) ONE tone: frame and "i" in a single colour, no halo; g: ink, h: paper
  const tone = P2.fold === "h" ? chrome.card : P2.fold === "g" ? foldMarkColour(look.basemap, chrome.ink) : chrome.ink;
  const bare = one || P2.fold === "d" || P2.fold === "e" || P2.fold === "f" || P2.fold === "s";
  const framed = P2.fold === "d" || P2.fold === "s";
  const rr = (n: number) => (P2.fold === "s" ? 0 : n / 2);
  // (T729) the card's spacing from the window's edge, its own (not the chip's grid)
  const EDGE = 8;
  return (
    <>
      {P2.credits === "c" && (
        <View testID="map-credits-strip" pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: P2.creditRow, backgroundColor: chrome.card, borderTopWidth: 1, borderTopColor: chrome.ink }} />
      )}
      {P2.credits === "b" && folded ? (
        <Pressable testID="map-credits-fold" accessibilityRole="button" accessibilityLabel={P2_WORDS.creditsFold} aria-expanded={false}
                   onPress={() => setFolded(false)} hitSlop={8}
                   style={{ position: "absolute", right: row.wordsRight, bottom: Math.round((P2.creditRow - G.chip) / 2), height: G.chip,
                            ...(bare ? { width: G.chip }
                                : P2.fold === "b" ? { paddingLeft: 5, paddingRight: 9, columnGap: 6, flexDirection: "row" as const }
                                : P2.fold === "a" ? { width: G.chip, borderRadius: G.chip / 2 } : { width: G.chip }),
                            alignItems: "center", justifyContent: "center",
                            ...(bare ? {} : { backgroundColor: chrome.card, borderWidth: P2.fold === "a" ? 1.5 : 1, borderColor: chrome.ink, boxShadow: `2px 2px 0 ${chrome.shadow}` }) }}>
          {bare ? (
            <>
              {/* (round 4, no fill) a paper cut-out round the glyph, like the printed words' halo: the map shows through, the glyph reads on light, dark and satellite */}
              {one && (
                <>
                  <View aria-hidden pointerEvents="none" style={{ position: "absolute", width: G.chip - 4, height: G.chip - 4, borderWidth: 2, borderColor: tone }} />
                  <View aria-hidden pointerEvents="none" style={{ position: "absolute", alignItems: "center" }}>
                    <View style={{ width: 3, height: 3, backgroundColor: tone }} />
                    <View style={{ width: 3, height: 7, marginTop: 2, backgroundColor: tone }} />
                  </View>
                </>
              )}
              {framed && (
                <>
                  <View aria-hidden pointerEvents="none" style={{ position: "absolute", width: G.chip, height: G.chip, borderRadius: rr(G.chip), borderWidth: 2, borderColor: chrome.card }} />
                  <View aria-hidden pointerEvents="none" style={{ position: "absolute", width: G.chip - 4, height: G.chip - 4, borderRadius: rr(G.chip - 4), borderWidth: 1.5, borderColor: chrome.ink }} />
                  {/* the "i" is DRAWN (a dot over a stem, with a paper halo), so it is centred by its own sizes, not by a font's line box */}
                  <View aria-hidden pointerEvents="none" style={{ position: "absolute", alignItems: "center" }}>
                    <View style={{ width: 6, height: 6, backgroundColor: chrome.card, alignItems: "center", justifyContent: "center" }}>
                      <View style={{ width: 3, height: 3, backgroundColor: chrome.ink }} />
                    </View>
                    <View style={{ width: 6, height: 10, backgroundColor: chrome.card, alignItems: "center", justifyContent: "center" }}>
                      <View style={{ width: 3, height: 7, backgroundColor: chrome.ink }} />
                    </View>
                  </View>
                </>
              )}
              {!framed && !one && FOLD_HALO.map(([x, y]) => (
                <Text key={`${x}${y}`} aria-hidden importantForAccessibility="no-hide-descendants" maxFontSizeMultiplier={TEXT_GROWTH_CAP}
                      style={{ position: "absolute", color: chrome.card, fontFamily: SEMI, fontSize: P2.fold === "e" ? 22 : P2.fold === "f" ? 20 : 15, lineHeight: 24, left: x, right: -x, top: -1 + y, textAlign: "center" }}>
                  {P2.fold === "f" ? P2_WORDS.creditsC : P2_WORDS.creditsFoldMark}</Text>))}
              {!framed && !one && <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP}
                    style={{ position: "absolute", left: 0, right: 0, top: -1, textAlign: "center", color: chrome.ink, fontFamily: SEMI, fontSize: P2.fold === "e" ? 22 : P2.fold === "f" ? 20 : 15, lineHeight: 24 }}>
                {P2.fold === "f" ? P2_WORDS.creditsC : P2_WORDS.creditsFoldMark}</Text>}
            </>
          ) : (<>
          {P2.fold === "b" && (
            <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: chrome.ink, alignItems: "center", justifyContent: "center" }}>
              <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: SEMI, fontSize: 11, lineHeight: 13 }}>{P2_WORDS.creditsFoldMark}</Text>
            </View>
          )}
          <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP}
                style={{ color: chrome.ink, fontFamily: SEMI, fontSize: P2.fold === "b" ? 12 : 16, lineHeight: P2.fold === "b" ? 14 : 18 }}>
            {P2.fold === "b" ? P2_WORDS.creditsTag : P2.fold === "c" ? P2_WORDS.creditsC : P2_WORDS.creditsFoldMark}
          </Text></>)}
        </Pressable>
      ) : (
        <PrintedCredit words={words} chrome={chrome} right={row.wordsRight} foot={row.wordsBottom}
                       maxWidth={Math.max(G.wordsMin, (mapWidth || width) - insetLeft - row.wordsLeft - row.wordsRight)}
                       open={on} onPress={() => setOn((v) => !v)} onLongPress={onLongPress} />
      )}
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

/** (round 4) the eight points round a bare glyph, 1.5 dp out: the paper halo */
const FOLD_HALO = [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5], [-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]] as const;
