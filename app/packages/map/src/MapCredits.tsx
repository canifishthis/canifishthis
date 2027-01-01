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
 * must still be able to find the licence information"): the "i" opens the words again. The "i" is DRAWN (a dot over a stem).
 * (T1542, owner 2026-12-11 "A: white card everywhere") it stands on the theme's card (`chrome.card`) with the ink frame and ink "i", like the
 * map's rail buttons, on every map and ground, satellite included (dark theme: the dark card, the light "i"). The row stands UNDER the key and
 * the switch (`GEOMETRY.creditRow`).
 * The map UI rule: square corners, a card, our type, no loose text.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { CREDITS_FOLD_MS, IMAGERY, MAP_CHROME_WORDS } from "@app/core";
import { GEOMETRY, type FootRow } from "./chrome";
import { badgeShown, creditLines, linkAt, type CreditPart, type MapAt } from "./credits";
import type { Look } from "./look";
import type { MapChrome } from "./map-props";
import { HALO, PrintedCredit } from "./PrintedCredit";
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

export function MapCredits({ soft = false, look, chrome, row, insetLeft = 0, words, mapWidth, onOpenLink, where, onLongPress, useBackLayer = ownBack, modalBack: Back = NoWrap }: {
  /** TRIAL: the soft button of the Conditions map */
  soft?: boolean;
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
  const badgeText = { fontFamily: TEXT, fontSize: G.lineFont, lineHeight: G.lineHeight } as const;
  // (T729) the card's spacing from the window's edge, its own (not the chip's grid)
  const EDGE = G.cardEdge;
  return (
    <>
      {folded ? (
        // (T1497) a 44 px press target (MIN_HIT) round the 28 px mark, which stands at the row's foot
        <Pressable testID="map-credits-fold" accessibilityRole="button" accessibilityLabel={MAP_CHROME_WORDS.creditsFold} aria-expanded={false}
                   onPress={() => setFolded(false)}
                   style={{ position: "absolute", right: row.wordsRight - (44 - G.chip) / 2, bottom: row.badgeBottom, width: 44, height: 44,
                            alignItems: "center", justifyContent: "flex-end" }}>
          {/* (T1497, T1542) a square card with the ink frame and a drawn "i"; drawn, so it is centred by its own sizes, not a font's line box */}
          <View aria-hidden pointerEvents="none" style={{ width: G.chip, height: G.chip, alignItems: "center", justifyContent: "center" }}>
            <View testID="map-credits-fold-card" style={{ position: "absolute", width: G.chip - G.foldInset, height: G.chip - G.foldInset, borderWidth: soft ? 0 : G.foldFrame, borderColor: chrome.ink, ...(soft ? { borderRadius: 7, boxShadow: `0px 1px 5px ${chrome.shadow}55` } : {}),
                                                          backgroundColor: chrome.card }} />
            <View style={{ width: G.foldStem, height: G.foldI }}>
              <View testID="map-credits-fold-dot" style={{ position: "absolute", top: 0, width: G.foldStem, height: G.foldStem, backgroundColor: chrome.ink }} />
              <View style={{ position: "absolute", top: G.foldStem + G.foldDotGap, width: G.foldStem, height: G.foldI - G.foldStem - G.foldDotGap, backgroundColor: chrome.ink }} />
            </View>
          </View>
        </Pressable>
      ) : (
        <PrintedCredit words={words} chrome={chrome} right={row.wordsRight} foot={row.wordsBottom}
                       maxWidth={Math.max(G.wordsMin, (mapWidth || width) - insetLeft - row.wordsLeft - row.wordsRight)}
                       open={on} onPress={() => setOn((v) => !v)} onLongPress={onLongPress} />
      )}
      {badge && (
        // Esri's required credit, in the row after the scale (it reads, it takes no press). (owner 2026-12-19: "powered by esri in
        // satellite also should have no white background") BARE WORDS, as the printed credit at the right is: no box, no frame, ink
        // with the same paper halo (`HALO`), so it reads on the imagery without a white patch over it
        <View testID="esri-badge" pointerEvents="none"
              style={{ position: "absolute", left: row.badgeLeft + insetLeft, bottom: row.badgeBottom, height: G.chip, justifyContent: "center",
                       paddingHorizontal: G.gap }}>
          <View>
            {HALO.map(([x, y]) => (
              <Text key={`${x}${y}`} aria-hidden importantForAccessibility="no-hide-descendants" maxFontSizeMultiplier={TEXT_GROWTH_CAP}
                    numberOfLines={1} style={{ ...badgeText, color: chrome.card, position: "absolute", left: x, right: -x, top: y }}>{IMAGERY.badge}</Text>))}
            <Text testID="esri-badge-words" numberOfLines={1} maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ ...badgeText, color: chrome.ink }}>{IMAGERY.badge}</Text>
          </View>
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
                  style={{ width: Math.min(G.cardMax, width - 4 * EDGE), maxHeight: Math.max(G.cardMinHeight, height - 8 * EDGE),
                           backgroundColor: chrome.card, borderWidth: 1,
                           borderColor: chrome.ink, boxShadow: `2px 2px 0 ${chrome.shadow}` }}>
              <ScrollView contentContainerStyle={{ padding: G.cardPad, gap: G.gap }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: SEMI, fontSize: G.titleFont, lineHeight: G.titleLine }}>Map credits</Text>
                  <Pressable testID="map-credits-close" accessibilityRole="button" accessibilityLabel="Close the credits"
                             onPress={() => setOn(false)} hitSlop={10}
                             style={{ paddingHorizontal: G.gap, paddingVertical: 2, borderWidth: 1, borderColor: chrome.ink }}>
                    <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: SEMI, fontSize: G.lineFont, lineHeight: G.closeLine }}>Close</Text>
                  </Pressable>
                </View>
                {lines.map((l) => (
                  <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} key={l.id} testID={`map-credit-${l.id}`}
                        style={{ color: chrome.sub, fontFamily: TEXT, fontSize: G.lineFont, lineHeight: G.cardLine }}>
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
