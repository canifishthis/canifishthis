/**
 * (T1297, owner 2026-11-29) THE PARTS OF A WATER'S INFO TAB, laid out the way the app's other cards are: a FOLDING SECTION (the
 * `BasinDays` fold: a name, one summary line, a chevron; `aria-expanded`), LABELLED ROWS (a quiet label, a strong value), a KEY STRIP
 * (the few numbers an angler wants first), and the PINNED DEPTH MAP of a charted lake (the gauge page's `MiniMap`, bare, the one
 * shared style). Nothing here reads data: `WaterInfo` hands it words and numbers.
 */
import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { Icon, type IconName } from "./icons";
import { hitProps, MIN_HIT } from "./regs/hit";
import { round, SPACE, type Palette } from "./theme";
import { TYPE } from "./type";
import { MiniMap } from "./MiniMap";
import { mapModes } from "@app/ui";
import type { Camera, MapProps, TileEndpoints } from "@app/map";
import { accessKey, INFO_MAP_WORDS, type AccessPoint, type SectionKey } from "@app/core";
import { infoMarkColours } from "@app/map/colours";

const card = (palette: Palette) => ({ borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box,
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
          {!open && summary ? <Text numberOfLines={2} style={{ ...TYPE.caption, color: palette.sub }}>{summary}</Text> : null}
        </View>
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </Pressable>
      {open && <View style={{ ...card(palette), padding: SPACE.s3, gap: SPACE.s2 }}>{children}</View>}
    </View>
  );
}

/** One labelled fact: the label quiet, the value strong; they wrap under each other when the text is large. */
export function InfoRow({ label, value, palette, testID }: { label: string; value: string; palette: Palette; testID?: string }) {
  return (
    <View testID={testID} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline",
                                   columnGap: SPACE.s3, rowGap: 2, paddingVertical: SPACE.s1,
                                   borderTopWidth: 1, borderTopColor: palette.line }}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{label}</Text>
      <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

/** A row that goes somewhere: the same row, a chevron at its end. */
export function InfoLink({ label, hint, icon = "next", onPress, palette, testID }: {
  label: string; hint?: string; icon?: IconName; onPress: () => void; palette: Palette; testID: string;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} {...hitProps({ w: 200, h: MIN_HIT })}
               style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT,
                        borderTopWidth: 1, borderTopColor: palette.line }}>
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{label}</Text>
        {hint ? <Text style={{ ...TYPE.caption, color: palette.sub }}>{hint}</Text> : null}
      </View>
      <Icon name={icon} colour={palette.sub} size={16} />
    </Pressable>
  );
}

/** The key strip: up to three cells, each a strong value over a quiet label; the cells wrap at a large text size. */
export function KeyStrip({ cells, palette, testID }: {
  cells: readonly { label: string; value: string; sub?: string | null }[]; palette: Palette; testID: string;
}) {
  return (
    <View testID={testID} style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s2 }}>
      {cells.map((c) => (
        <View key={c.label} style={{ ...card(palette), flexGrow: 1, flexBasis: 96, padding: SPACE.s3, gap: 2 }}>
          <Text style={{ ...TYPE.micro, color: palette.sub }}>{c.label}</Text>
          <Text style={{ ...TYPE.figureBig, color: palette.ink }}>{c.value}</Text>
          {c.sub ? <Text style={{ ...TYPE.caption, color: palette.sub }}>{c.sub}</Text> : null}
        </View>
      ))}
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
                                  groups: { water: true, admin: false, protected: false, access: false, ownership: false } });
export const DEPTH_CARD_MODES = DEPTH_CARD_LOOK.modes;
export const DEPTH_CARD_GROUPS = DEPTH_CARD_LOOK.activeGroups;
export const DEPTH_MAP_HEIGHT = 168;

export function DepthMap({ at, theme, palette, camera, sections, basemap, lakes, label, testID, access = null }: {
  at: TileEndpoints; theme: string; palette: Palette; camera: Camera; sections: readonly SectionKey[];
  basemap?: MapProps["basemap"]; lakes: MapProps["lakes"]; label: string; testID: string;
  /**
   * (T1332, M2) the lake's public access points (`access_points`: launch, dock, marina, campground), drawn over the chart and
   * CLUSTERED by the map so they never overlap (a cluster says what is in it); a key under the map names the letters. Null
   * or none: nothing drawn, no key (an uncharted lake gets this map only with some: core `lakeGetsPinnedMap`).
   */
  access?: readonly AccessPoint[] | null;
}) {
  const info = useMemo(() => (access?.length ? { key: `access:${sections.join(",")}`, box: null, stem: null, reach: null, marks: [], access } : null),
                       [access, sections]);
  const key = accessKey(access);
  const { ink, paper } = infoMarkColours(theme);
  return (
    <View testID={testID} style={{ borderBottomWidth: 1, borderBottomColor: palette.line2 }}>
      <View accessibilityLabel={label} style={{ height: DEPTH_MAP_HEIGHT, overflow: "hidden" }}>
        <MiniMap at={at} palette={palette} theme={theme} camera={camera} height={DEPTH_MAP_HEIGHT} bare creditsChip zoomControls view="plain"
                 basemap={basemap} modes={DEPTH_CARD_MODES} groups={DEPTH_CARD_GROUPS} lakes={lakes}
                 waterLine={{ sections }} info={info} />
      </View>
      {key.length > 0 && (
        <View testID={`${testID}-access-key`} accessibilityLabel={`${INFO_MAP_WORDS.accessKey}: ${key.map((k) => k.words).join(", ")}`}
              style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s3, rowGap: SPACE.s1,
                       paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s1, backgroundColor: palette.card }}>
          {key.map((k) => (
            <View key={k.kind} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
              <View style={{ width: 22, height: 22, borderRadius: round(22), backgroundColor: ink, borderWidth: 2, borderColor: paper,
                             alignItems: "center", justifyContent: "center" }}>
                <Text style={{ ...TYPE.bodyStrong, fontSize: 12, lineHeight: 15, color: paper }}>{k.letter}</Text>
              </View>
              <Text style={{ ...TYPE.small, color: palette.ink }}>{k.words}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
