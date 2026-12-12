/** (T1540 proposal, branch proposal/0121-t1540: never merged) See `./SaveInView.d.ts`. */
import { IN_VIEW_FIRST, IN_VIEW_WORDS, type InViewWater } from "@app/core/corridor-save";
import { useBackLayer } from "@app/ui";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "../Button";
import { Card } from "../Card";
import { Chevron } from "../Chevron";
import { Icon, type IconName } from "../icons";
import { Pressable } from "../Pressable";
import { Sheet } from "../Sheet";
import { Text } from "../Text";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import type { InViewSheet } from "./SaveInView";

/** One row that opens something: an icon, its words, a line under them, and a chevron (`next`: another screen; `fold`: in place). */
function Row({ palette, icon, title, sub, chevron = "next", open = false, first = false, onPress, testID }: {
  palette: Palette; icon: IconName | null; title: string; sub?: string; chevron?: "next" | "fold"; open?: boolean;
  /** the first row in its frame: no line above it */
  first?: boolean;
  onPress: () => void; testID: string;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={testID} accessibilityLabel={sub ? `${title}. ${sub}` : title}
               style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingVertical: SPACE.s2,
                        borderTopWidth: first ? 0 : 1, borderTopColor: palette.line }}>
      {icon && <Icon name={icon} colour={palette.accent} size={20} />}
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{title}</Text>
        {sub && <Text style={{ ...TYPE.small, color: palette.sub }}>{sub}</Text>}
      </View>
      <Chevron kind={chevron} open={open} colour={palette.sub} />
    </Pressable>
  );
}

/** The bordered card one save row sits in: bright frame, as it is tapped (the look of today's "Save … for offline" row). */
function Frame({ palette, children }: { palette: Palette; children: React.ReactNode }) {
  return <View style={{ marginTop: SPACE.s2, borderWidth: 1, borderColor: palette.accent, backgroundColor: palette.card,
                        paddingHorizontal: SPACE.s2 }}>{children}</View>;
}

const waterRow = (palette: Palette, w: InViewWater, inView: InViewSheet, first: boolean) => (
  <Row key={w.item} palette={palette} first={first} icon="download" title={w.name} testID={`in-view-${w.item}`}
       sub={w.item === inView.openItem ? `${IN_VIEW_WORDS.kind(w.kind)} · ${IN_VIEW_WORDS.open}` : IN_VIEW_WORDS.kind(w.kind)}
       onPress={() => inView.onSave(w.item)} />
);

/** A and C: the waters, or why there are none */
function WaterList({ palette, inView, fold }: { palette: Palette; inView: InViewSheet; fold: boolean }) {
  const [all, setAll] = useState(false);
  const ws = inView.waters;
  if (ws === null) return null;
  if (ws.length === 0) return <Text style={{ ...TYPE.small, color: palette.sub, paddingVertical: SPACE.s2 }}>{IN_VIEW_WORDS.none}</Text>;
  const shown = fold && !all ? ws.slice(0, IN_VIEW_FIRST) : ws;
  const rest = ws.length - IN_VIEW_FIRST;
  return (
    <>
      {shown.map((w, i) => waterRow(palette, w, inView, i === 0))}
      {fold && rest > 0 && (
        <Row palette={palette} icon={null} title={all ? IN_VIEW_WORDS.fewer : IN_VIEW_WORDS.more(rest)} chevron="fold" open={all}
             onPress={() => setAll((x) => !x)} testID="in-view-more" />
      )}
    </>
  );
}

export function SaveInViewRows({ palette, inView }: { palette: Palette; inView: InViewSheet }) {
  if (inView.option === "a") {
    return (
      <View testID="in-view-list" style={{ marginTop: SPACE.s3 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{IN_VIEW_WORDS.head}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub, marginBottom: SPACE.s1 }}>{IN_VIEW_WORDS.order}</Text>
        <Frame palette={palette}><WaterList palette={palette} inView={inView} fold /></Frame>
      </View>
    );
  }
  if (inView.option === "b") {
    return (
      <Frame palette={palette}>
        <Row palette={palette} icon="map" title={IN_VIEW_WORDS.pick} sub={IN_VIEW_WORDS.pickSub} onPress={inView.onPick}
             testID="in-view-pick" first />
      </Frame>
    );
  }
  return (
    <Frame palette={palette}>
      <Row palette={palette} icon="download" title={inView.openItem ? IN_VIEW_WORDS.other : IN_VIEW_WORDS.inView}
           sub={IN_VIEW_WORDS.otherSub} onPress={inView.onList} testID="in-view-open-list" first />
    </Frame>
  );
}

export function SaveInViewOnMap({ palette, inView, pick, onCancelPick, list, onCloseList, bottom }: {
  palette: Palette; inView: InViewSheet | undefined;
  pick: "off" | "on" | "noName"; onCancelPick: () => void;
  list: boolean; onCloseList: () => void; bottom: number;
}) {
  // B's wait is a back layer: back puts it away, as Cancel does
  useBackLayer(pick !== "off", onCancelPick);
  return (
    <>
      {pick !== "off" && (
        <View pointerEvents="box-none" style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, bottom: bottom + MAP_EDGE }}>
          <View style={{ ...palette.lift }}>
            <Card palette={palette} testID="in-view-pick-card">
              <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
                <Icon name="map" colour={palette.ink} size={24} />
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>
                  {pick === "noName" ? IN_VIEW_WORDS.pickNoName : IN_VIEW_WORDS.pickHint}
                </Text>
              </View>
              <View style={{ marginTop: SPACE.s2 }}>
                <Button palette={palette} kind="ghost" label={IN_VIEW_WORDS.cancel} onPress={onCancelPick} testID="in-view-pick-cancel" />
              </View>
            </Card>
          </View>
        </View>
      )}
      {inView && (
        <Sheet open={list} onClose={onCloseList} title={IN_VIEW_WORDS.inView} sub={IN_VIEW_WORDS.order} palette={palette} scroll>
          <View testID="in-view-sheet" style={{ paddingTop: SPACE.s2 }}>
            <WaterList palette={palette} inView={inView} fold={false} />
          </View>
        </Sheet>
      )}
    </>
  );
}
