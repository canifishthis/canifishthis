/**
 * A water's header: the way back, and its views as ONE strip — identical on every screen a water is read on.
 *
 *   ‹ Back-to-where-you-came-from                              share  ×   (× leaves every water: owner 2026-10-22 late;
 *                                                                          share sends its web link: T385)
 *   Rules   Conditions   Info   Map         (the selected view underscored in ink: the regs header's tabs, v11; T1189 added Info)
 *
 * ONE ORDER, LEFT TO RIGHT, and it is the swipe's (`@app/core` `WATER_VIEWS`): a finger moving left brings in the
 * view written to the right. The strip and the swipe can never disagree because they read the same list.
 *
 * IT DOES NOT MOVE. The row sits in the same place on Regulations, Conditions and Map, so the control you just used
 * is where you left it: it is drawn by the water frame ONLY (`WaterFrame`, T44), never by a view.
 *
 * TWO SOURCES, ONE DRAWING. In water mode, and on a Conditions-tab reach, the Shell provides `WaterViewsContext`: the
 * views on offer, the one on screen and where back goes. Without it (a screen mounted alone) the row falls back to the
 * `face` / `onFace` props, offering Regulations and Conditions. The header's swipe is the frame's (it wraps this row
 * and the name row under it).
 *
 * Both labels stay visible rather than showing only the alternative: which questions this water answers is itself
 * information, and a reader who does not know Conditions exists will never go looking for it.
 */
import { useNarrowWindow } from "./NameValue";
import { useContext, useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { ADD_SPOT_WORDS, TO_REGULATIONS, WATER_BACK, WATER_VIEWS, waterBackName, WATER_VIEWS_LABEL, WATER_VIEW_LABEL, WATER_VIEW_SHORT, viewTab, type ConditionsFit, type WaterView } from "@app/core";
import { WaterViewsContext } from "./ViewSwipe";
import { useCoachRefs, useCoachTarget } from "./CoachMarks";
import { Icon, IconText } from "./icons";
import { hitProps } from "./regs/hit";
import { giveTabFocus, keepTabFocus } from "./tabFocus";
import { FACE, LABEL_PROPS, LABEL_SCALE, TYPE, labelMinWidth } from "./type";
import { useScaleUpTo } from "./textScale";

/** the header's side gutters, px: the strip's room before its layout is measured (the window less both) */
const VIEWS_GUTTER = 16;
import { SPACE, type Palette } from "./theme";

export type Face = "conditions" | "regulations" | "info";

const toView = (f: Face): WaterView => (f === "regulations" ? "regs" : f);

export function FaceBar({ palette, face, onFace, onBack, backLabel, title }: {
  palette: Palette; face: Face; onFace: (f: Face) => void;
  onBack?: () => void;
  /** Where back goes, in the reader's words — "Conditions", "Map", "Search". */
  backLabel?: string;
  /** (T2144, owner 2026-12-29, ui-late-top "B: Name beside Back") the water's name, in the place of back's word; absent: the word, and the name has a row of its own. */
  title?: React.ReactNode;
}) {
  const ctx = useContext(WaterViewsContext);
  const views = ctx?.views ?? (["regs", "conditions"] as const);
  const on = ctx?.on ?? toView(face);
  const pick = ctx?.onView ?? ((v: WaterView) => { if (v !== "map") onFace(v === "regs" ? "regulations" : v); });
  const back = ctx?.onBack ?? onBack;
  const label = ctx?.backLabel ?? backLabel ?? WATER_BACK;
  const close = ctx?.close ?? null;
  const share = ctx?.share ?? null;
  const backRef = useCoachTarget("water:back");   // (T456) the walkthrough's "Back to the map" step rings it

  return (
    <View style={{ gap: SPACE.s1 }}>
      {(back || close) && (
        // ‹ at the left, × at the right of the same 32-tall row: the row's height does not change
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 32, ...(title ? { gap: SPACE.s2 } : {}) }}>
          {back ? (
            // (T40) 44 × 44 to the touch: the row is 32 tall and "‹  Map" (the shortest place back goes) about 36 wide
            <Pressable ref={backRef} onPress={back} accessibilityRole="button" accessibilityLabel={waterBackName(label)} testID="water-back"
                       {...hitProps({ w: 36, h: 32 })} style={{ minHeight: 32, justifyContent: "center", flexShrink: 1 }}>
              {/* (T2098) a spot's name can be long: one line that gives way to the row's other end */}
              {title ? <Icon name="back" colour={palette.accent} size={20} />
                : <IconText name="back" text={label} oneLine style={{ ...TYPE.metaBold, fontSize: 13, color: palette.accent }} />}
            </Pressable>
          ) : !title && <View />}
          {title}
          {/* (T385) the right end: what Share said, Share, and × */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: ctx?.saveSpot ? 12 : 4, flexShrink: share?.said ? 1 : 0 }}>
            {share?.said && (
              // (T385) "Link copied", or why it could not be shared: in the row, beside the control it answers
              <Text testID="water-share-said" accessibilityLiveRegion="polite" numberOfLines={2}
                    style={{ ...TYPE.meta, flexShrink: 1, textAlign: "right", color: palette.sub }}>{share.said}</Text>
            )}
            {ctx?.saveSpot && (
              // (T2099, owner 2026-12-28 "A: Pin button") 12 apart, so that no two of the three 44 × 44 targets overlap
              <Pressable onPress={ctx.saveSpot} accessibilityRole="button" accessibilityLabel={ADD_SPOT_WORDS.here}
                         testID="water-save-spot" {...hitProps({ w: 32, h: 32 })}
                         style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
                <Icon name="spots" colour={palette.accent} size={20} />
              </Pressable>
            )}
            {share && (
              // (T385) the phone's share sheet (the web's, else the link copied): 32 drawn, 44 × 44 to the touch
              <Pressable onPress={share.press} accessibilityRole="button" accessibilityLabel={share.label}
                         aria-disabled={share.busy} disabled={share.busy}
                         testID="water-share" {...hitProps({ w: 32, h: 32 })}
                         style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
                <Icon name="share" colour={palette.accent} size={20} />
              </Pressable>
            )}
            {close && (
              // (owner 2026-10-22 late) one tap out of every water, to the tab the first was opened from; 32 drawn,
              // 44 × 44 to the touch, at the row's right edge where a sheet's × sits
              <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={ctx!.closeLabel}
                         testID="water-close" {...hitProps({ w: 32, h: 32 })}
                         style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
                <Icon name="close" colour={palette.sub} size={20} />
              </Pressable>
            )}
          </View>
        </View>
      )}
      {views.length > 0 && <ViewTabs palette={palette} views={views} on={on} onView={pick} conditionsFit={ctx?.conditionsFit} />}
    </View>
  );
}

/**
 * The view strip: the regs header's tabs (v11 `.segm[role=tablist]`: 700 --t4, 22 px apart, the selected one
 * underscored 3 px in ink, the rest in `sub`), with a hairline under the whole row so it reads as the header's edge.
 */
export function ViewTabs({ palette, views, on, onView, conditionsFit = "unknown" }: {
  palette: Palette; views: readonly WaterView[]; on: WaterView; onView: (v: WaterView) => void;
  /** (T1342) "none": the Conditions tab is drawn grey and named "Conditions, no gauge data"; it still opens. */
  conditionsFit?: ConditionsFit;
}) {
  const shown = WATER_VIEWS.filter((v) => views.includes(v));
  useEffect(() => giveTabFocus(on), [on]);   // (T1703) the keyboard's place, kept across the change of view
  const coach = useCoachRefs();   // (T293) the walkthrough points at Regulations and Conditions (`view:<view>`)
  // (T1203) THE WORDS FIT THE ROW OR SHORTEN: the row's room and the full words' width are MEASURED (an invisible twin row of the
  // full words, as the place label's), and when the words are wider than the room "Regulations" is "Rules" (core
  // `WATER_VIEW_SHORT`; the full word stays the accessible name). Decided from widths, not from a text-size threshold, so it holds
  // at any window width and any text size. The labels are a fixed row's: one line, capped at `LABEL_SCALE` (type.ts, the one rule).
  // THE FIRST PAINT IS DECIDED FROM AN ESTIMATE (`labelMinWidth`: the words' width at this text size; the window less the header's
  // gutters for the room), so the strip does not draw full words for a frame and then change; the measures replace the estimate as
  // soon as the layout reports them. `need` is read from a twin that is NOT limited by the row (below), so it is the words' own
  // width on the web and on a phone alike.
  const scale = useScaleUpTo(LABEL_SCALE);
  const win = useWindowDimensions().width;
  const [room, setRoom] = useState<number | null>(null);
  const [need, setNeed] = useState<number | null>(null);
  const estNeed = shown.reduce((w, v) => w + labelMinWidth(WATER_VIEW_LABEL[v], { fontSize: 14, letterSpacing: TYPE.regsTab.letterSpacing }, scale, 0, 0.56), 22 * (shown.length - 1));
  // THE RULE: full words unless a real size says they do not fit. A room that is unknown or zero (no layout yet, a window of no
  // width as under jsdom, a row hidden or unmounted mid-measure) is "not measured", never "too narrow": the words stay whole.
  const roomNow = room !== null && room > 0 ? room : win > 0 ? win - 2 * VIEWS_GUTTER : 0;
  const needNow = need !== null && need > 0 ? need : estNeed;
  const short = roomNow > 0 && needNow > roomNow;
  const tight = useNarrowWindow();   // (T2125) a phone's browser at 200 % zoom: the four short words fit only closer together
  const text = { ...TYPE.regsTab, fontSize: 14, lineHeight: 18, paddingBottom: 6 };
  return (
    <View testID="water-views-room" onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
    <View accessibilityRole="tablist" accessibilityLabel={WATER_VIEWS_LABEL}
          // (T1401) "Facts" is a letter longer than "Info": the shortened strip closes its gaps to 18 so the four words still fit the narrowest row
          style={{ flexDirection: "row", gap: short ? (tight ? SPACE.s2 : 18) : 22, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      {shown.map((v) => {
        const sel = v === on;
        const tab = viewTab(v, conditionsFit);   // (T1342) grey on a known no-gauge water: a look and a name, never aria-disabled (it opens)
        return (
          <Pressable key={v} ref={coach(`view:${v}`)} onPress={() => { if (!sel) { keepTabFocus(v); onView(v); } }}
                     accessibilityRole="tab" aria-selected={sel} accessibilityLabel={tab.name} testID={`water-view-${v}`}
                     accessibilityHint={v === "regs" ? TO_REGULATIONS.hint : undefined}
                     // (T40) the strip's row is 38 tall and "Map" (14 px bold) about 30 wide: grown to 44 × 44 inside the 22 px gap
                     {...hitProps({ w: 28, h: 38 })}
                     style={{ minHeight: 38, justifyContent: "flex-end", paddingTop: 2, marginBottom: -1,
                              borderBottomWidth: 2, borderBottomColor: sel ? palette.accent : "transparent" }}>
            <Text {...LABEL_PROPS} style={{ ...TYPE.regsTab, fontSize: 14, lineHeight: 18, paddingBottom: 6,
                           // (T1342, owner 2026-12-01 "A: Thin") no gauge: the readable grey AND the regular weight, thinner than its neighbours
                           ...(tab.grey ? { fontFamily: FACE.text } : {}),
                           color: tab.grey ? palette.tabNone : sel ? palette.ink : palette.sub }}>{short ? WATER_VIEW_SHORT[v] : WATER_VIEW_LABEL[v]}</Text>
          </Pressable>
        );
      })}
    </View>
    {/* the measuring twin: the full words, one row, invisible, at the same text size. Its box is far wider than any row and the words
        are not clamped or shrunk, so the inner row's width is what the words need - whatever room the strip has (Yoga on a phone
        measures a child at the parent's width at most; an unlimited box is how that limit is kept off the measure). Zero height and
        hidden overflow: the wide box adds nothing to the page's scroll. */}
    <View aria-hidden pointerEvents="none" importantForAccessibility="no-hide-descendants"
          style={{ position: "absolute", left: 0, top: 0, width: 4000, height: 0, overflow: "hidden", opacity: 0 }}>
      <View testID="water-views-twin" onLayout={(e) => setNeed(e.nativeEvent.layout.width)}
            style={{ flexDirection: "row", gap: 22, alignSelf: "flex-start" }}>
        {shown.map((v) => <Text key={v} style={{ ...text, flexShrink: 0 }} maxFontSizeMultiplier={LABEL_SCALE}>{WATER_VIEW_LABEL[v]}</Text>)}
      </View>
    </View>
    </View>
  );
}
