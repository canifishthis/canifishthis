/**
 * (T1297, owner 2026-11-29) THE PARTS OF A WATER'S INFO TAB, laid out the way the app's other cards are: a FOLDING SECTION (the
 * `BasinDays` fold: a name, one summary line, a chevron; `aria-expanded`), LABELLED ROWS (a quiet label, a strong value), and the PINNED DEPTH MAP of a charted lake (the gauge page's `MiniMap`, bare, the one
 * shared style). Nothing here reads data: `WaterInfo` hands it words and numbers.
 */
import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { Chevron } from "./Chevron";
import { Divider } from "./Divider";
import { hitProps, MIN_HIT } from "./regs/hit";
import { MAP_EDGE, round, SPACE, type Palette } from "./theme";
import { CAPPED_SCALE, TYPE } from "./type";
import { useCappedScale } from "./textScale";
import { Icon } from "./icons";
import { MiniMap } from "./MiniMap";
import { mapError, mapModes, useLayoutClass } from "@app/ui";
import { zoomButtonsShown } from "./MapRail";
import { ErrorState } from "./ErrorState";
import { LABEL_SCALE } from "./type";
import { MAP_GEOMETRY, type Camera, type MapProps, type TileEndpoints } from "@app/map";
import { accessKey, accessKeyLabel, accessPrivateKey, FACTS_MAP_PIECE, FACTS_MAP_WORDS, INFO_MAP_WORDS, type AccessPoint, type SectionKey } from "@app/core";
import { infoMarkColours } from "@app/map/colours";

const card = (palette: Palette) => ({ borderWidth: 1, borderColor: palette.line, borderRadius: palette.r.box,
                                      backgroundColor: palette.card, overflow: "hidden" }) as const;

/**
 * A section that folds: its title sits ON THE FRAME'S GUTTER (the water frame's one left edge, `tools/water-frame-layout.test.ts`), the
 * body in a card under it. Shut, it shows one line of what is inside. `open` is its first state.
 */
export function InfoSection({ title, summary, open: first = true, palette, testID, children }: {
  title: string; summary?: string | null; open?: boolean; palette: Palette; testID: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(first);
  return (
    <View testID={testID} style={{ gap: SPACE.s1 }}>
      <Pressable testID={`${testID}-toggle`} accessibilityRole="button" accessibilityLabel={title} aria-expanded={open}
                 onPress={() => setOpen(!open)} {...hitProps({ w: 200, h: MIN_HIT })}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT }}>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{title}</Text>
          {!open && summary ? <Text numberOfLines={2} style={{ ...TYPE.small, color: palette.sub }}>{summary}</Text> : null}
        </View>
        <Chevron kind="fold" open={open} colour={palette.sub} size={16} />
      </Pressable>
      {open && <View style={{ ...card(palette), padding: SPACE.s3, gap: SPACE.s2 }}>{children}</View>}
    </View>
  );
}

/** One labelled fact: the label quiet, the value strong; they wrap under each other when the text is large. */
export function InfoRow({ label, value, sub = null, palette, testID }: {
  label: string; value: string; /** a quiet line under the value (a survey year) */ sub?: string | null; palette: Palette; testID?: string;
}) {
  return (
    <View testID={testID}>
      <Divider palette={palette} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline",
                     columnGap: SPACE.s3, rowGap: 2, paddingVertical: SPACE.s1 }}>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{label}</Text>
        <View style={{ flexShrink: 1, alignItems: "flex-end" }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink, textAlign: "right" }}>{value}</Text>
          {sub ? <Text style={{ ...TYPE.small, color: palette.sub, textAlign: "right" }}>{sub}</Text> : null}
        </View>
      </View>
    </View>
  );
}

/** A row that goes somewhere: the same row, a chevron at its end. */
export function InfoLink({ label, hint, kind = "next", onPress, palette, testID }: {
  /** `next` goes to another screen; `external` leaves the app or jumps to the map (UI-SPEC 6.2) */
  label: string; hint?: string; kind?: "next" | "external"; onPress: () => void; palette: Palette; testID: string;
}) {
  return (
    <View>
      <Divider palette={palette} />
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} {...hitProps({ w: 200, h: MIN_HIT })}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT }}>
        <View style={{ flex: 1 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{label}</Text>
          {hint ? <Text style={{ ...TYPE.small, color: palette.sub }}>{hint}</Text> : null}
        </View>
        <Chevron kind={kind} colour={palette.sub} size={16} />
      </Pressable>
    </View>
  );
}

/**
 * THE PINNED MAP of a charted lake: the gauge page's mini map (`MiniMap`: the same component, tiles, theme and lifecycle,
 * bare), the lake fitted, lit as the water, the Depth colouring on through the shared style (the Info map's own `mapModes` with Depth chosen, never a second list). It writes no
 * saved layer choice and moves no other map.
 */
const DEPTH_CARD_LOOK = mapModes({ tab: "runs", flowParam: "discharge", horizon: 0, zoomedOut: false, paired: true, statusOk: false,
                                  water: "regulations", basemap: "map", imageryUp: true, infoDepth: true,
                                  // (T1332 review) only TOGGLEABLE groups: water, admin, protected and access are fixed, and naming them is refused (a reported error, nothing hidden; as BrowseHost learned)
                                  groups: { ownership: false } });
export const DEPTH_CARD_MODES = DEPTH_CARD_LOOK.modes;
export const DEPTH_CARD_GROUPS = DEPTH_CARD_LOOK.activeGroups;
export const DEPTH_MAP_HEIGHT = 168;

export function DepthMap({ at, theme, palette, camera, sections, basemap, lakes, label, testID, access = null, lockTo = null, fill = false,
                          height = DEPTH_MAP_HEIGHT, name = null, onOpen }: {
  at: TileEndpoints; theme: string; palette: Palette; camera: Camera; sections: readonly SectionKey[];
  basemap?: MapProps["basemap"]; lakes: MapProps["lakes"]; label: string; testID: string;
  /**
   * (T1332, M2) the lake's public access points (`access_points`: launch, dock, marina, campground), drawn over the chart and
   * CLUSTERED by the map so they never overlap (a cluster says what is in it); a key under the map names the letters. Null
   * or none: nothing drawn, no key (an uncharted lake gets this map only with some: core `lakeGetsPinnedMap`). (T1354) A
   * possibly private point is drawn with its own grey mark, and the key names it.
   */
  access?: readonly AccessPoint[] | null;
  /** (T1332, owner 2026-11-30) hold the map to the lake (core `infoMapLock` of its box); null: not held */
  lockTo?: MapProps["lockTo"];
  /** (T1366) fill the pane it is in (the wide split's bordered map pane, which draws the frame) instead of its fixed height and own foot line */
  fill?: boolean;
  /** (T1362) the map's height, px (the lake's shape: core `factsMapFrame`); the phone's Facts map only */
  height?: number;
  /**
   * (T1362) the water's name, as a framed chip at the map's top-left (it is the page's heading, role `header`: the title row
   * above the map is gone on this view). Null: no chip, the frame's title row says it.
   */
  name?: string | null;
  /** (T1362) the expand button's press: this water's Map tab. Absent: no button. Only with a `name` chip (the phone's Facts map). */
  onOpen?: () => void;
}) {
  // (T1399, T1372 item 10; owner T1212 "definitely drop +/-") no + / - on a phone-width window: a phone pinches and double-taps; wide windows keep them
  const zoomControls = zoomButtonsShown(useLayoutClass());
  const info = useMemo(() => (access?.length ? { key: `access:${sections.join(",")}`, box: null, stem: null, reach: null, marks: [], access } : null),
                       [access, sections]);
  const key = accessKey(access);
  // (T1354, owner 2026-12-01 "Own grey mark") a possibly private mark is grey on the map; the key names it
  const privateKey = accessPrivateKey(access);
  const { ink, paper, grey } = infoMarkColours(theme);
  const lines = Math.ceil(2 * useCappedScale());   // the name keeps its words at larger text, as the title row's did (T40)
  const framed = name !== null && !fill;
  // (T1362) the © stands above the expand button, as it stands in the Map tab's corner: the button's room, then the chip's gap
  const creditLift = onOpen ? MAP_EDGE + FACTS_MAP_PIECE + MAP_GEOMETRY.gap - MAP_GEOMETRY.bottom : undefined;
  // (W46) a map failure is reported AND said under the map, never a map quietly missing its marks
  const [failed, setFailed] = useState(false);
  const onError = (e: Error) => { mapError(e); setFailed(true); };
  return (
    <View testID={testID} style={fill ? { flex: 1 } : { borderBottomWidth: 1, borderBottomColor: palette.line2 }}>
      <View accessibilityLabel={label} style={fill ? { flex: 1, overflow: "hidden" } : { height, overflow: "hidden" }}>
        {/* (T1362) the lake lit (feature-state `selected`: its ring) and the rest of the map veiled and faded, on both engines */}
        <MiniMap at={at} palette={palette} theme={theme} camera={camera} height={height} style={fill ? { flex: 1 } : undefined} bare creditsChip zoomControls={zoomControls} view="plain"
                 basemap={basemap} modes={DEPTH_CARD_MODES} groups={DEPTH_CARD_GROUPS} lakes={lakes}
                 waterLine={{ sections }} highlight={sections} veil info={info} onError={onError} lockTo={lockTo} insetCredits={creditLift} />
        {framed && name !== "" && (
          // (T1362) THE NAME ON THE MAP: a framed chip at the top-left, MAP_EDGE in, the card's fill, ink text, an ink border and the
          // map cards' hard shadow; the page's heading for a screen reader
          <View pointerEvents="box-none" style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, top: MAP_EDGE, alignItems: "flex-start" }}>
            <View testID={`${testID}-name`} style={{ maxWidth: "100%", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink,
                                                    borderRadius: palette.r.box, paddingHorizontal: SPACE.s2, paddingVertical: SPACE.s1, ...palette.lift }}>
              <Text accessibilityRole="header" numberOfLines={lines} maxFontSizeMultiplier={CAPPED_SCALE}
                    style={[TYPE.headerName, { color: palette.ink }]}>{name}</Text>
            </View>
          </View>
        )}
        {framed && onOpen && (
          // (T1362) EXPAND: the same as the Map tab, one press; 44 px, framed like the map's other buttons
          <Pressable testID={`${testID}-open`} onPress={onOpen} accessibilityRole="button" accessibilityLabel={FACTS_MAP_WORDS.open}
                     {...hitProps({ w: FACTS_MAP_PIECE, h: FACTS_MAP_PIECE })}
                     style={({ pressed }) => ({ position: "absolute", right: MAP_EDGE, bottom: MAP_EDGE, width: FACTS_MAP_PIECE, height: FACTS_MAP_PIECE,
                                                alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: palette.line2,
                                                borderRadius: palette.r.box, backgroundColor: pressed ? palette.tint : palette.card, ...palette.lift })}>
            <Icon name="whole" colour={palette.ink} size={20} />
          </Pressable>
        )}
      </View>
      {failed && <ErrorState palette={palette} size="small" message={INFO_MAP_WORDS.mapFailed} testID={`${testID}-failed`} />}
      {/* (T1354 review) the grey line alone is a key too: a lake whose only marks may be private */}
      {(key.length > 0 || privateKey) && (
        <View testID={`${testID}-access-key`} accessibilityLabel={accessKeyLabel(access)}
              style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s3, rowGap: SPACE.s1,
                       paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s1, backgroundColor: palette.card }}>
          {key.map((k) => (
            <View key={k.kind} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
              <View style={{ width: 22, height: 22, borderRadius: round(22), backgroundColor: ink, borderWidth: 2, borderColor: paper,
                             alignItems: "center", justifyContent: "center" }}>
                <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.bodyStrong, fontSize: 12, lineHeight: 15, color: paper }}>{k.letter}</Text>
              </View>
              <Text style={{ ...TYPE.small, color: palette.ink }}>{k.words}</Text>
            </View>
          ))}
          {privateKey && (
            <View testID={`${testID}-access-key-private`} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
              <View style={{ width: 22, height: 22, borderRadius: round(22), backgroundColor: grey, borderWidth: 2, borderColor: paper }} />
              <Text style={{ ...TYPE.small, color: palette.ink }}>{privateKey}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
