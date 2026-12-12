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
 * (T1497, T1504, owner 2026-12-10 "B's fold, with a better i") THE WORDS SHOW WHEN THE MAP OPENS, THEN FOLD into a one-tone square "i"
 * (after `CREDITS_FOLD_MS` or the first press on the page, where the page has a document; OpenStreetMap's rule allows both, and "the user
 * must still be able to find the licence information"): the "i" opens the words again. The "i" is DRAWN (a dot over a stem), one tone, no
 * halo: ink on the normal map, white on satellite (`foldMarkColour`). The row stands UNDER the key and the switch (`GEOMETRY.creditRow`).
 * The map UI rule: square corners, a card, our type, no loose text.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { CREDITS_FOLD_MS, IMAGERY, MAP_CHROME_WORDS } from "@app/core";
import { foldMarkColour, GEOMETRY, type FootRow } from "./chrome";
import { badgeShown, creditLines, linkAt, type CreditPart, type MapAt } from "./credits";
import type { Look } from "./look";
import type { MapChrome } from "./map-props";
import { PrintedCredit } from "./PrintedCredit";
import { useProposal } from "./proposal";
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
  // (T1497) shown first, folded after `CREDITS_FOLD_MS` or the first press on the page; the "i" shows them again (and they fold again the same way)
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    if (folded || on) return;
    const t = setTimeout(() => setFolded(true), CREDITS_FOLD_MS);
    const d = (globalThis as { document?: { addEventListener: (k: string, f: (e: { target?: unknown }) => void) => void; removeEventListener: (k: string, f: (e: { target?: unknown }) => void) => void } }).document;
    // a press on the credit words themselves is the reader opening the card: it must not fold them first (the OSM licence stays findable)
    const fold = (e: { target?: unknown }) => {
      const t = e.target as { closest?: (s: string) => unknown } | null | undefined;
      if (t?.closest?.('[data-testid="map-credits-line"]')) return;
      setFolded(true);
    };
    d?.addEventListener("pointerdown", fold);
    return () => { clearTimeout(t); d?.removeEventListener("pointerdown", fold); };
  }, [folded, on]);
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
  // (PROPOSAL fold, branch proposal/0121-r4 only; owner 2026-12-11 "Should light mode be white here too?") A: the "i" on a white card with
  // the ink frame and ink "i" (the rail's buttons' look) on every ground; B: that card on the map, satellite keeps today's white mark;
  // none: today's one tone, no fill
  const fold = useProposal("fold");
  const carded = fold === "a" || (fold === "b" && look.basemap !== "satellite");
  const tone = carded ? chrome.ink : foldMarkColour(look.basemap, chrome.ink);
  // (T729) the card's spacing from the window's edge, its own (not the chip's grid)
  const EDGE = 8;
  return (
    <>
      {folded ? (
        // (T1497) a 44 px press target (MIN_HIT) round the 28 px mark, which stands at the row's foot
        <Pressable testID="map-credits-fold" accessibilityRole="button" accessibilityLabel={MAP_CHROME_WORDS.creditsFold} aria-expanded={false}
                   onPress={() => setFolded(false)}
                   style={{ position: "absolute", right: row.wordsRight - (44 - G.chip) / 2, bottom: row.badgeBottom, width: 44, height: 44,
                            alignItems: "center", justifyContent: "flex-end" }}>
          {/* (T1497) a square frame and a drawn "i", ONE tone; drawn, so it is centred by its own sizes, not a font's line box */}
          <View aria-hidden pointerEvents="none" style={{ width: G.chip, height: G.chip, alignItems: "center", justifyContent: "center" }}>
            <View style={{ position: "absolute", width: G.chip - 4, height: G.chip - 4, borderWidth: 2, borderColor: tone,
                           ...(carded ? { backgroundColor: chrome.card } : {}) }} />
            <View style={{ width: 3, height: 12 }}>
              <View style={{ position: "absolute", top: 0, width: 3, height: 3, backgroundColor: tone }} />
              <View style={{ position: "absolute", top: 5, width: 3, height: 7, backgroundColor: tone }} />
            </View>
          </View>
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
