/**
 * (T424) THE MAP'S CREDITS, ONE COMPONENT FOR BOTH MAPS: a plain "©" (T1401: text, no frame or ground, 44 px press) that opens a
 * card naming every source drawn (`creditLines(look)`, credits.ts — the only list). Neither renderer's own attribution
 * control is on any more (the web's HTML one and the binding's "i" differed in what they listed and how), so the wording,
 * order and look are the same on the web and the phone, and the licences' wording is ours to keep right: ODbL's
 * "© OpenStreetMap contributors" is linked in the card's Basemap and Streams-and-rules lines, one tap from the map;
 * the imagery provider's badge (`IMAGERY.badge`; Esri's "Powered by Esri") stays visible beside the scale while its imagery
 * is the ground (Esri's own requirement).
 *
 * (T1431 pick A, T1420; owner 2026-12-05) WHERE: in the ONE ROW over the foot line (`footRow`, chrome.ts), from the left: the
 * Mapbox logo (the engine's), this © in the (i)'s place, the scale, Esri's badge. ON A MAPBOX MAP THERE IS NO © OF OURS
 * (`button` false): the SDK's own (i) stands there, because a credit button of our own needs Mapbox's approval; the opening
 * line below still shows. A bare map (an illustration) draws none; the page that carries it credits the data.
 *
 * THE OPEN CARD is a Modal (T729), centred over everything, never under the legend.
 * The map UI rule: square corners, a card, our type, no loose text.
 *
 * SHOWN FIRST (OSMF attribution guideline, checked 2026-11-06): the credit must be visible when a map first shows, and
 * may then fold away — on a dismiss, or after five seconds — as long as the chip still finds it. So the first map of a
 * session shows "© OpenStreetMap contributors" above the row for `STARTUP_MS`, then folds to the chip (the SDK's (i) on
 * Mapbox); later maps in the same session start folded (the guideline does not ask for it again on every map or on return
 * from background).
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { IMAGERY, LICENCES } from "@app/core";
import { GEOMETRY, type FootRow } from "./chrome";
import { badgeShown, creditLines, linkAt, type CreditPart, type MapAt } from "./credits";
import type { Look } from "./look";
import type { MapChrome } from "./map-props";
import { PrintedCredit } from "./PrintedCredit";
import { TEXT_GROWTH_CAP } from "./textCap";

const TEXT = "Archivo_400Regular", SEMI = "Archivo_600SemiBold";

/** How long the startup credit shows before it folds to the chip (OSMF: "automatically after five seconds"). */
export const STARTUP_MS = 5000;
/** (T1333) ODbL's words, from the one source registry */
export const STARTUP_CREDIT: string = LICENCES.odbl.attribution;
/**
 * (T1431) the opening credit line's widest: from the grid's left edge to the right edge's grid (it wraps inside it, whole);
 * never under 140, a window not yet measured. Nothing stands at its right: the row under it is all at the left.
 */
export function startupMaxWidth(width: number, insetLeft = 0): number {
  return Math.max(140, width - insetLeft - GEOMETRY.scaleLeft - GEOMETRY.scaleLeft);
}
/** One startup credit per session: true once any map has shown it. */
let shownThisSession = false;
/** Tests only: start a new session. */
export function resetStartupCredit(): void { shownThisSession = false; }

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

export function MapCredits({ look, chrome, row, insetLeft = 0, button = true, line = false, words = "", mapWidth, onOpenLink, where, onLongPress, useBackLayer = ownBack, modalBack: Back = NoWrap }: {
  look: Pick<Look, "view" | "modes" | "groups" | "basemap">; chrome: MapChrome;
  /** (T1431) the row over the foot line this draws in (`footRow`) */
  row: FootRow;
  /** how far the map's left edge is covered (the web's desktop nav rail, MapProps.insetLeft): the row starts after it */
  insetLeft?: number;
  /** false on a Mapbox map: never a © of ours (needs Mapbox's approval); since T1435 the SDK's (i) is off too and `line` stands there */
  button?: boolean;
  /** (T1435) a Mapbox map: our printed credit line over the row (the SDK's (i) is off); a tap on it opens the card */
  line?: boolean;
  /** (T1462) the printed words (core's, per engine and ground), bare at the row's right edge when `line` */
  words?: string;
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
  const [startup, setStartup] = useState(() => !line && !shownThisSession);
  useEffect(() => {
    if (!startup) return;
    shownThisSession = true;
    const t = setTimeout(() => setStartup(false), STARTUP_MS);
    return () => clearTimeout(t);
  }, [startup]);
  const requestClose = useBackLayer(on, () => setOn(false));
  // (T729) THE CARD DESCRIBES THE LOOK IT WAS OPENED ON: a tab change (Map, Conditions, Runs) changes the look, and the card
  // goes with it, scrim and all. One rule: if the card is not what the reader asked for, nothing of it is in the tree
  // (the Modal is rendered only while `on`, so a scrim can never outlive its card).
  const lookSig = JSON.stringify([look.view, look.modes, look.groups, look.basemap]);
  useEffect(() => { setOn(false); }, [lookSig]);
  const lines = creditLines(look);
  const G = GEOMETRY;
  const { width, height } = useWindowDimensions();
  // (T1431) the chip is a `chip` glyph in a 44 px press (`row.credit` is that box's corner)
  const badge = badgeShown(look.basemap);
  // (T729) the card's spacing from the window's edge, its own (not the chip's grid)
  const EDGE = 8;
  return (
    <>
      {/* (T1431) THE © IN THE ROW: where the Mapbox (i) stands on a Mapbox map, a 44 px press with the glyph in its middle */}
      {button && (
        <View testID="map-credits" pointerEvents="box-none"
              style={{ position: "absolute", left: row.credit.left + insetLeft, bottom: row.credit.bottom }}>
          <Pressable testID="map-credits-chip" accessibilityRole="button" accessibilityLabel="Map credits"
                     aria-expanded={on} onPress={() => setOn((v) => !v)} onLongPress={onLongPress}
                     style={{ width: G.target, height: G.target, alignItems: "center", justifyContent: "center" }}>
            {/* (T1401, T1372 item 6) PLAIN TEXT, not a button: no frame, no ground. The press stays 44 x 44 (the Pressable above); a `card`
                halo keeps the glyph readable over any map colour; `ink` (never the faint `sub`: on satellite and dark it is the reader's only way into the credits, T1431 review), underlined as the button it is */}
            <View testID="map-credits-face" style={{ width: G.chip, height: G.chip, alignItems: "center", justifyContent: "center" }}>
              {/* the glyph grows with the system text to 1.3 (a phone tab bar's cap, ui-native type.ts LABEL_SCALE) */}
              <Text maxFontSizeMultiplier={1.3}
                    style={{ color: chrome.ink, fontFamily: SEMI, fontSize: 15, lineHeight: 18, textDecorationLine: "underline",
                             textShadowColor: chrome.card, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } }}>©</Text>
            </View>
          </Pressable>
        </View>
      )}
      {line && (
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
      {startup && !on && (
        // above the row, at the grid's left edge, where the card opens: nothing stands over it, and it wraps whole at any
        // width or text size (`startupMaxWidth`): the attribution stays whole and readable
        <Pressable testID="map-credits-startup" accessibilityRole="button" accessibilityLabel={STARTUP_CREDIT}
                   onPress={() => setStartup(false)}
                   style={{ position: "absolute", left: G.scaleLeft + insetLeft, bottom: row.top + G.gap,
                            maxWidth: startupMaxWidth(width, insetLeft), paddingHorizontal: 6,
                            paddingVertical: 3, backgroundColor: chrome.card, borderWidth: 1, borderColor: chrome.ink }}>
          <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: TEXT, fontSize: 12, lineHeight: 14 }}>{STARTUP_CREDIT}</Text>
        </Pressable>
      )}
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
