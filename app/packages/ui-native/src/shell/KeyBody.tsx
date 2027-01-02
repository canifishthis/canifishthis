/**
 * (T2197, jasij 2027-01-02 "A: pieces of the map") THE OPEN KEY, ONE DRAWING FOR EVERY MAP: groups with a small heading, and a row for each mark: a small piece of the map
 * with a river or an area on it, all the same size, and its words.
 */
import { KEY_ISOLATE_WORDS, MAP_KEY } from "@app/core";
import { landKeyColours, notFishingColours, type LandKind } from "@app/map/colours";
import type { ReactNode } from "react";
import { View } from "react-native";
import { MAP_PIECE, MapPiece, type MapPieceMark } from "../icons";
import { Pressable } from "../Pressable";
import { MIN_HIT, hitProps } from "../regs/hit";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

/** a piece of the map, or a mark of the map's own on its ground */
export type KeyMark = MapPieceMark | { readonly node: ReactNode };
/** `press`: shows this one alone; `on`: it is alone; `off`: another is */
export interface KeyEntry { readonly key: string; readonly mark: KeyMark; readonly words: string; readonly press?: () => void; readonly off?: boolean; readonly on?: boolean }
export interface KeyGroup { readonly title?: string; readonly rows?: readonly KeyEntry[]; /** rows of another drawing, under them */ readonly body?: ReactNode; readonly note?: string | null }

function Sample({ mark, theme }: { mark: KeyMark; theme: string }) {
  const ground = landKeyColours(theme).park.ground;
  return "node" in mark ? <View style={{ width: MAP_PIECE.w, minHeight: MAP_PIECE.h, alignItems: "center", justifyContent: "center", backgroundColor: ground }}>{mark.node}</View>
    : <MapPiece mark={mark} ground={ground} />;
}

/** one mark and its words */
export function KeyRow({ r, palette, theme }: { r: KeyEntry; palette: Palette; theme: string }) {
  const style = { flexDirection: "row", alignItems: "center", columnGap: SPACE.s3, minHeight: r.press ? MIN_HIT : 36, paddingVertical: SPACE.s1, opacity: r.off ? 0.4 : 1 } as const;
  const body = <><Sample mark={r.mark} theme={theme} /><Text style={{ ...(r.on ? TYPE.bodyStrong : TYPE.body), color: palette.ink, flexGrow: 1, flexShrink: 1 }}>{r.words}</Text></>;
  return r.press ? <Pressable testID="legend-entry" accessibilityRole="button" aria-pressed={!!r.on} accessibilityLabel={KEY_ISOLATE_WORDS.entry(r.words, !!r.on)} onPress={r.press} {...hitProps({ w: 200, h: MIN_HIT })} style={style}>{body}</Pressable>
                 : <View testID="legend-entry" style={style}>{body}</View>;
}

export function KeyBody({ groups, palette, theme }: { groups: readonly (KeyGroup | null)[]; palette: Palette; theme: string }) {
  return (
    <View testID="map-key-card" accessibilityLabel={MAP_KEY.chip.label}>
      {groups.filter((g) => g !== null).map((g, i) => (
        <View key={i} style={{ paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s2, rowGap: g.body ? SPACE.s1 : 0, borderTopWidth: i && g.title ? 1 : 0, borderTopColor: palette.line }}>
          {g.title && <Text accessibilityRole="header" style={{ ...TYPE.metaBold, color: palette.sub, paddingVertical: SPACE.s1 }}>{g.title}</Text>}
          {g.rows?.map((r) => <KeyRow key={r.key} r={r} palette={palette} theme={theme} />)}
          {g.body}
          {g.note && <Text style={{ ...TYPE.meta, color: palette.sub, paddingVertical: SPACE.s1 }}>{g.note}</Text>}
        </View>
      ))}
    </View>
  );
}

/** (T2211) water nobody may fish (a lagoon, a pond of a mine), on every map: the grey with the dashed edge */
export function notFishingEntry(theme: string): KeyEntry {
  const shut = notFishingColours(theme);
  return { key: "off", words: MAP_KEY.notFishing, mark: { area: shut.fill, rim: shut.edge, rimDash: "4 3" } };
}

/** the land's four areas, the same on every map */
export function landGroup(theme: string): KeyGroup {
  const c = landKeyColours(theme);
  return { title: MAP_KEY.landTitle, rows: (Object.keys(MAP_KEY.land) as LandKind[]).map((k) => ({
    key: k, words: MAP_KEY.land[k],
    mark: c[k].hatch === "none" ? { area: c[k].colour, soft: c[k].opacity, rim: c[k].edge } : { area: c[k].ground, hatch: c[k].colour, cross: c[k].hatch === "double", rim: c[k].edge } })) };
}

/** (T2211) the red hatching and its word, for a river's own small map, which has no Key: shown while the map draws such land (`MapProps.onClosedLand`) */
export function ClosedLandKey({ palette, theme }: { palette: Palette; theme: string }) {
  const r = landGroup(theme).rows!.find((x) => x.key === "closed")!;
  return (
    <View testID="closed-land-key" style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
      <Sample mark={r.mark} theme={theme} /><Text style={{ ...TYPE.metaSemi, color: palette.ink, flexShrink: 1 }}>{r.words}</Text>
    </View>
  );
}
