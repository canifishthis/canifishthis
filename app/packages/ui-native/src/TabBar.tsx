/**
 * The bottom bar: Map · Conditions · Spots · More, and the map is home.
 *
 * (T48, owner 2026-10-22, Claude's recommendation) ONE PLACE FOR EACH KIND OF THING: the top bar is search alone, the
 * side rail is Layers alone, and everything you go TO is a tab here — the two maps, your spots (a tab again: its list,
 * open, show on the map, add) and More (what the top-left hamburger held: Glossary, Data sources & dates, Display,
 * About, Report a problem, Contact — moved, not copied). Search left the bar for the top bar's always-open field.
 *
 * Smaller than it was (owner: "we could make the bar smaller"): a 20 px icon over its label with tighter padding — four
 * targets still 44 px tall and a quarter of the width each. Hidden in water mode and while a spot is added (`route.ts`
 * `bottomBarShown`).
 *
 * (N1, owner 2026-10-22) The icons are the app's one set, Lucide at 1.75 (`icons.tsx`): map, waves, map-pin, ellipsis.
 *
 * THE SECOND "SELECTED" CUE IS THE INK UNDERSCORE, NOT A FILLED PILL (the audit's open point, delegated; Claude
 * 2026-10-22). Colour alone (ink against sub) carries the state nowhere a reader is colour-blind or the phone is in
 * sunlight, so the selected tab needs a shape too. The underscore already is one, and it is the app's ONE way of
 * saying "this one": the water's view strip and the regs header's tabs mark theirs with the same ink rule. A pill
 * would be a second selection language beside it, a rounded tile against square chrome, and a new filled colour under
 * an ink icon — one more pair for the palette gate (T39) to hold in light, dark and the colour-blind palette.
 */
import { useNarrowWindow } from "./NameValue";
import { useCoachRefs } from "./CoachMarks";
import { useWindowDimensions, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { BROWSE_TABS } from "@app/core";
import { Icon, type IconName } from "./icons";
import { TYPE, LABEL_PROPS, LABEL_SCALE, labelMinWidth } from "./type";
import { useScaleUpTo } from "./textScale";
import type { Palette } from "./theme";
import { hitProps } from "./regs/hit";

/** The tabs and their names are core's (`BROWSE_TABS`, T60): each key is also the icon that draws it. */
export const TABS = BROWSE_TABS satisfies readonly { k: IconName; t: string }[];

export type TabKey = (typeof TABS)[number]["k"];

/** The bar's measures: 20 px icons (22 before T48), 3 px to the label, 5 / 4 px above and below (9 / 10 before). */
export const TAB_BAR = { icon: 20, iconSmall: 24, gap: 3, padTop: 5, padBottom: 4, minHit: 44 } as const;

/** the least room a name has round it in capitals, or they run together */
const APART = 14;

export function TabBar({ active, onChange, palette }:
  { active: TabKey; onChange: (k: TabKey) => void; palette: Palette }) {
  const coach = useCoachRefs();   // (T257) the first-run tour points at the tabs (`tab:<key>`)
  const scale = useScaleUpTo(LABEL_SCALE);
  const narrow = useNarrowWindow();   // (T2125, the owner's pick look-zoom A) a phone's browser at 200 % zoom: only the chosen tab has room for its name
  // (T2197, jasij 2027-01-02 "the tabs on very small screens with big text is bad") where the capitals would leave no room between the words, the words as they are written,
  // shared out by their own widths, under larger signs
  const { width } = useWindowDimensions(), small = !narrow && width > 0 && TABS.reduce((sum, { t }) => sum + labelMinWidth(t, TYPE.tab, scale, APART, 0.65), 0) > width;
  return (
    <View accessibilityRole="tablist"
          // A HARD RULE, in ink. The bar sat on a pale hairline, which on a white card is
          // barely a line at all — the tabs floated. `ink` at 1.5 makes the bar a printed
          // edge, which is the whole language: cut corners, hairlines of ink, offset slabs.
          style={{ flexDirection: "row", borderTopWidth: 1.5, borderTopColor: palette.ink,
                   backgroundColor: palette.card, paddingTop: TAB_BAR.padTop, paddingBottom: TAB_BAR.padBottom }}>
      {TABS.map(({ k, t }) => {
        const on = k === active;
        return (
          <Pressable {...hitProps({ w: 80, h: TAB_BAR.minHit })} key={k} onPress={() => onChange(k)} ref={coach(`tab:${k}`)}
                     accessibilityRole="tab" aria-selected={on}
                     accessibilityLabel={t}
                     // (T1201) equal shares, but never narrower than the label at the OS text size: the bar GROWS the tab
                     // that needs it ("CONDITIONS") before the label is cut (type.ts, the one rule)
                     style={{ ...(small ? { flexGrow: 1, flexBasis: "auto" } : { flex: 1 }), alignItems: "center", gap: TAB_BAR.gap, paddingVertical: 2,
                              minWidth: small ? TAB_BAR.minHit : narrow && !on ? TAB_BAR.icon : labelMinWidth(t, TYPE.tab, scale, 4, 0.65),
                              minHeight: TAB_BAR.minHit, justifyContent: "center" }}>
            <Icon name={k} colour={on ? palette.ink : palette.sub} size={small ? TAB_BAR.iconSmall : TAB_BAR.icon} />
            {/* the label is always there: an icon alone is a guess (T2125: but in so narrow a window, by the owner's pick) */}
            {/* (T243, T1201) the label grows with the OS text size to LABEL_SCALE, as the platforms' own tab bars hold theirs,
                one line, whole; its tab grows to hold it (`minWidth` above). A screen reader says the name in full anyway */}
            {(on || !narrow) && <Text {...LABEL_PROPS}
                  style={{ ...TYPE.tab, ...(small ? { textTransform: "none" } : null), color: on ? palette.ink : palette.sub }}>{t}</Text>}
            {/* THE SELECTED TAB IS UNDERSCORED, not just tinted. Colour alone carries the
                state nowhere a reader is colour-blind or the screen is in sunlight, and a
                solid bar under the label is how a printed index marks its page. */}
            <View style={{ height: 2, width: 22,
                           backgroundColor: on ? palette.ink : "transparent" }} />
          </Pressable>
        );
      })}
    </View>
  );
}
