/**
 * (T2007) THE MAPS' PICKER AS TABS: Game fish | Salmon, Flow | Level | Temp | Change, Runs | Stocked | Depth. One look on every map, and the
 * look of the same choice on a Conditions card (`TabRow`, T1938): the chosen tab is open to what stands over it, with the accent along its
 * top. In the bar (`FootLine`) they share the width that the Key leaves; on a desktop they are a card on the map.
 */
import { View } from "react-native";
import { useNarrowWindow } from "../NameValue";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { useCoachTarget } from "../CoachMarks";
import { LoadingState } from "../LoadingState";
import { TAB_MARK, labelScale, type PickOption } from "../PickRows";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { MIN_HIT, hitProps } from "../regs/hit";
import { SwitchFish, SWITCH_FISH_WIDTH, type SwitchFishKind } from "../SwitchFish";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE, labelMinWidth } from "../type";

export interface FootTab extends PickOption {
  readonly testID?: string;
  /** (T1428) its painted fish */
  readonly fish?: SwitchFishKind;
  /** (T130) why it can't be chosen, under its word */
  readonly note?: string;
  readonly enabled?: boolean;
  readonly busy?: boolean;
}

/** the bar's height: a 44 px press under the 3 px mark */
export const FOOT_TAB_H = MIN_HIT + TAB_MARK;
/** the least room at the sides of a word: the four of Conditions stand beside the Key on a 320 px phone */
const PAD = SPACE.s1;
/** a tab on a desktop's card has room around its word */
const PAD_WIDE = SPACE.s4;
const FISH_GAP = 5;
/** a word's glyph width in the bold face: "Change", the widest, measures 0.57 in Chrome */
export const TAB_EM = 0.6;
/** the busy cell's spinner */
const BUSY = 15;

export function FootTabs({ palette, tabs: given, testID, label, coach, busy }: {
  palette: Palette; tabs: readonly FootTab[]; testID: string; label: string;
  /** (T257) the key the first-run tour points at it by */
  coach?: string;
  /** the map is still painting the choice (`aria-busy`): said, not drawn, so the tabs keep their shape (T1495) */
  busy?: boolean;
}) {
  const ring = useCoachTarget(coach);
  // (T2125, the owner's pick look-zoom A) in a very narrow window no fish pictures, each tab as wide as its own word, and four stand two by two
  const narrow = useNarrowWindow(), twos = narrow && given.length > 3;
  const tabs = narrow ? given.map((t) => ({ ...t, fish: undefined })) : given;
  const card = tabsAsRail(useLayoutClass());
  const pad = card ? PAD_WIDE : PAD;
  const needs = tabs.map((t) => Math.max(MIN_HIT,
    labelMinWidth(t.chip, TYPE.regsBodyBold, labelScale(), 2 * pad, TAB_EM) + (t.fish ? SWITCH_FISH_WIDTH + FISH_GAP : 0) + (t.busy ? BUSY + FISH_GAP : 0),
    t.note ? labelMinWidth(t.note, TYPE.metaSemi, labelScale(), 2 * pad, TAB_EM) : 0));
  const min = Math.max(...needs);
  return (
    <View ref={ring} collapsable={false} testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} aria-busy={busy} {...radioKeyProps()}
          style={{ flexDirection: "row", backgroundColor: palette.wash,
                   ...(card ? { borderWidth: 1, borderColor: palette.line2, ...palette.lift } : { flexGrow: 1, flexBasis: twos ? 2 * min : narrow ? "auto" : 0, minWidth: narrow ? 0 : min * tabs.length, ...(twos ? { flexWrap: "wrap" } : null) }) }}>
      {tabs.map((t, i) => {
        const enabled = t.enabled !== false;
        return (
          <Pressable key={t.key} testID={t.testID ?? `${testID}-${t.key}`} onPress={t.onPress} disabled={!enabled} {...hitProps({ w: min, h: FOOT_TAB_H })}
                     accessibilityRole="radio" accessibilityLabel={t.label} aria-checked={t.on} aria-disabled={!enabled} aria-busy={t.busy}
                     style={{ flexGrow: 1, flexBasis: twos ? "50%" : 0, minWidth: narrow ? needs[i] : min, minHeight: FOOT_TAB_H, flexDirection: "row", columnGap: FISH_GAP, alignItems: "center", justifyContent: "center",
                              backgroundColor: t.on ? palette.card : palette.wash,
                              borderTopWidth: TAB_MARK, borderTopColor: t.on ? palette.accent : palette.wash,
                              borderLeftWidth: (twos ? i % 2 : i) ? 1 : 0, borderLeftColor: palette.line2 }}>
            {t.busy ? <LoadingState palette={palette} size={BUSY} colour={palette.sub} />
                    : t.fish && <SwitchFish kind={t.fish} testID={`${t.testID ?? `${testID}-${t.key}`}-fish`} />}
            <View style={{ alignItems: "center" }}>
              <Text {...LABEL_PROPS} style={{ ...(t.on ? TYPE.regsBodyBold : TYPE.regsBodySemi), color: t.on ? palette.ink : palette.sub }}>{t.chip}</Text>
              {t.note && <Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.sub }}>{t.note}</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
